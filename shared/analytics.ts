/**
 * Score statistics and GPA arithmetic. Pure functions over plain rows, so the
 * same numbers come out on the server (stored on the offering and in
 * summaries) and in tests against known datasets.
 */
import { round2, type GradingScheme, type Remark } from './grading';

export interface ScoredRow {
  total: number | null;
  grade: string | null;
  passed: boolean | null;
  remark: Remark;
}

export interface ScoreStats {
  /** Students in the batch. */
  count: number;
  /** Fully scored. */
  scored: number;
  /** Carrying a remark code instead of a score. */
  remarked: number;
  /** Neither scored nor remarked: still outstanding. */
  missing: number;
  sum: number;
  average: number | null;
  highest: number | null;
  lowest: number | null;
  passed: number;
  failed: number;
  /** Percentage of scored students who passed. */
  passRate: number | null;
  gradeDistribution: Record<string, number>;
}

export function summarizeScores(rows: readonly ScoredRow[], scheme: GradingScheme): ScoreStats {
  const gradeDistribution: Record<string, number> = Object.fromEntries(scheme.bands.map((b) => [b.grade, 0]));
  let scored = 0;
  let remarked = 0;
  let sum = 0;
  let passed = 0;
  let highest: number | null = null;
  let lowest: number | null = null;

  for (const row of rows) {
    if (row.remark !== 'none') {
      remarked += 1;
      continue;
    }
    if (row.total === null || row.grade === null) continue;
    scored += 1;
    sum += row.total;
    if (row.passed) passed += 1;
    highest = highest === null ? row.total : Math.max(highest, row.total);
    lowest = lowest === null ? row.total : Math.min(lowest, row.total);
    gradeDistribution[row.grade] = (gradeDistribution[row.grade] ?? 0) + 1;
  }

  return {
    count: rows.length,
    scored,
    remarked,
    missing: rows.length - scored - remarked,
    sum,
    average: scored ? round2(sum / scored) : null,
    highest,
    lowest,
    passed,
    failed: scored - passed,
    passRate: scored ? round2((passed / scored) * 100) : null,
    gradeDistribution,
  };
}

/** Add batch statistics together without re-reading the results behind them. */
export function mergeStats(all: readonly (ScoreStats | null)[]): ScoreStats {
  const merged: ScoreStats = {
    count: 0, scored: 0, remarked: 0, missing: 0, sum: 0, average: null,
    highest: null, lowest: null, passed: 0, failed: 0, passRate: null, gradeDistribution: {},
  };
  for (const stats of all) {
    if (!stats) continue;
    merged.count += stats.count;
    merged.scored += stats.scored;
    merged.remarked += stats.remarked;
    merged.missing += stats.missing;
    merged.sum += stats.sum;
    merged.passed += stats.passed;
    merged.failed += stats.failed;
    if (stats.highest !== null) merged.highest = merged.highest === null ? stats.highest : Math.max(merged.highest, stats.highest);
    if (stats.lowest !== null) merged.lowest = merged.lowest === null ? stats.lowest : Math.min(merged.lowest, stats.lowest);
    for (const [grade, n] of Object.entries(stats.gradeDistribution)) {
      merged.gradeDistribution[grade] = (merged.gradeDistribution[grade] ?? 0) + n;
    }
  }
  if (merged.scored) {
    merged.average = round2(merged.sum / merged.scored);
    merged.passRate = round2((merged.passed / merged.scored) * 100);
  }
  return merged;
}

/** A published result, reduced to what GPA arithmetic needs. */
export interface GpaRow {
  courseId: string;
  semesterId: string;
  semesterOrder: number;
  units: number;
  total: number | null;
  point: number | null;
  passed: boolean | null;
  remark: Remark;
}

export interface GpaPolicy {
  gpaEnabled: boolean;
  repeatPolicy: 'all_attempts' | 'best_attempt';
}

export interface GpaTotals {
  courses: number;
  unitsAttempted: number;
  unitsPassed: number;
  qualityPoints: number;
  gpa: number | null;
  averageScore: number | null;
}

/**
 * A row counts towards GPA when it has a grade point and carries credit.
 * Absent, incomplete, exempt and withdrawn results, and zero-unit courses,
 * are listed on the record but never enter the arithmetic. A failed course
 * counts: its units are attempted and it earns zero quality points.
 */
const countsTowardsGpa = (row: GpaRow) => row.remark === 'none' && row.point !== null && row.units > 0;

export function gpaTotals(rows: readonly GpaRow[], policy: GpaPolicy): GpaTotals {
  let unitsAttempted = 0;
  let unitsPassed = 0;
  let qualityPoints = 0;
  let scoreSum = 0;
  let scoreCount = 0;

  for (const row of rows) {
    if (row.remark === 'none' && row.total !== null) {
      scoreSum += row.total;
      scoreCount += 1;
    }
    if (!countsTowardsGpa(row)) continue;
    unitsAttempted += row.units;
    qualityPoints += (row.point as number) * row.units;
    if (row.passed) unitsPassed += row.units;
  }

  return {
    courses: rows.length,
    unitsAttempted,
    unitsPassed,
    qualityPoints,
    gpa: policy.gpaEnabled && unitsAttempted > 0 ? round2(qualityPoints / unitsAttempted) : null,
    averageScore: scoreCount ? round2(scoreSum / scoreCount) : null,
  };
}

/** Under 'best_attempt', a repeated course contributes only its highest-scoring attempt so far. */
function applyRepeatPolicy(rows: readonly GpaRow[], policy: GpaPolicy): readonly GpaRow[] {
  if (policy.repeatPolicy === 'all_attempts') return rows;
  const best = new Map<string, GpaRow>();
  const uncounted: GpaRow[] = [];
  for (const row of rows) {
    if (!countsTowardsGpa(row)) {
      uncounted.push(row);
      continue;
    }
    const current = best.get(row.courseId);
    if (!current || (row.point as number) > (current.point as number)) best.set(row.courseId, row);
  }
  return [...best.values(), ...uncounted];
}

export interface SemesterRecord extends GpaTotals {
  semesterId: string;
  semesterOrder: number;
  cumulativeUnits: number;
  cumulativeUnitsPassed: number;
  cumulativeQualityPoints: number;
  cgpa: number | null;
}

/**
 * A student's whole academic record from their published results: one entry
 * per semester in order, each with its GPA and the CGPA as it stood then.
 */
export function academicRecord(rows: readonly GpaRow[], policy: GpaPolicy): SemesterRecord[] {
  const bySemester = new Map<string, GpaRow[]>();
  for (const row of rows) {
    const list = bySemester.get(row.semesterId);
    if (list) list.push(row);
    else bySemester.set(row.semesterId, [row]);
  }

  const semesters = [...bySemester.entries()].sort((a, b) => a[1][0].semesterOrder - b[1][0].semesterOrder);
  const soFar: GpaRow[] = [];
  return semesters.map(([semesterId, semesterRows]) => {
    soFar.push(...semesterRows);
    const cumulative = gpaTotals(applyRepeatPolicy(soFar, policy), policy);
    return {
      semesterId,
      semesterOrder: semesterRows[0].semesterOrder,
      ...gpaTotals(semesterRows, policy),
      cumulativeUnits: cumulative.unitsAttempted,
      cumulativeUnitsPassed: cumulative.unitsPassed,
      cumulativeQualityPoints: cumulative.qualityPoints,
      cgpa: cumulative.gpa,
    };
  });
}

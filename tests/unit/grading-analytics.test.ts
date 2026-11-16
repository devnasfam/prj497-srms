import { describe, expect, it } from 'vitest';
import {
  DEMO_ASSESSMENT_POLICY,
  DEMO_GRADING_SCHEME,
  computeResult,
  gradeFor,
  round2,
  validateAssessmentPolicy,
  validateGradingScheme,
  validateScore,
  type AssessmentPolicy,
  type GradingScheme,
} from '@shared/grading';
import { academicRecord, gpaTotals, mergeStats, summarizeScores, type GpaRow, type ScoredRow } from '@shared/analytics';

const P3070 = DEMO_ASSESSMENT_POLICY;
const P4060: AssessmentPolicy = { version: 2, caMax: 40, examMax: 60 };
const SCHEME = DEMO_GRADING_SCHEME;

describe('grade bands under the demonstration scheme', () => {
  it.each([
    [0, 'F', 0, false],
    [39, 'F', 0, false],
    [40, 'E', 1, true],
    [44, 'E', 1, true],
    [45, 'D', 2, true],
    [49, 'D', 2, true],
    [50, 'C', 3, true],
    [59, 'C', 3, true],
    [60, 'B', 4, true],
    [69, 'B', 4, true],
    [70, 'A', 5, true],
    [100, 'A', 5, true],
  ])('a total of %i is grade %s (%i points)', (total, grade, point, passed) => {
    expect(gradeFor(total, SCHEME)).toMatchObject({ grade, point });
    const ca = Math.min(total, 30);
    const result = computeResult({ ca, exam: total - ca, remark: 'none' }, P3070, SCHEME);
    expect(result).toEqual({ total, grade, point, passed, complete: true, errors: [] });
  });

  it('a changed scheme (pass mark 45, no E band) grades the same totals differently', () => {
    const strict: GradingScheme = {
      version: 2,
      name: 'Strict',
      passMark: 45,
      gpaEnabled: true,
      bands: [
        { min: 70, max: 100, grade: 'A', point: 5 },
        { min: 60, max: 69, grade: 'B', point: 4 },
        { min: 50, max: 59, grade: 'C', point: 3 },
        { min: 45, max: 49, grade: 'D', point: 2 },
        { min: 0, max: 44, grade: 'F', point: 0 },
      ],
    };
    expect(validateGradingScheme(strict)).toEqual([]);
    const entry = { ca: 20, exam: 22, remark: 'none' as const };
    expect(computeResult(entry, P3070, SCHEME)).toMatchObject({ total: 42, grade: 'E', point: 1, passed: true });
    expect(computeResult(entry, P3070, strict)).toMatchObject({ total: 42, grade: 'F', point: 0, passed: false });
    expect(computeResult({ ...entry, exam: 25 }, P3070, strict)).toMatchObject({ total: 45, grade: 'D', passed: true });
  });
});

describe('assessment policies', () => {
  it('30/70 and 40/60 cap each component at its own maximum', () => {
    expect(computeResult({ ca: 30, exam: 70, remark: 'none' }, P3070, SCHEME).total).toBe(100);
    expect(computeResult({ ca: 40, exam: 60, remark: 'none' }, P4060, SCHEME).total).toBe(100);
    expect(computeResult({ ca: 35, exam: 60, remark: 'none' }, P4060, SCHEME).total).toBe(95);
    expect(computeResult({ ca: 35, exam: 60, remark: 'none' }, P3070, SCHEME)).toMatchObject({
      total: null,
      complete: false,
      errors: ['CA cannot be more than 30.'],
    });
    expect(computeResult({ ca: 30, exam: 65, remark: 'none' }, P4060, SCHEME).errors).toEqual(['Exam cannot be more than 60.']);
  });

  it('a policy must add up to 100', () => {
    expect(validateAssessmentPolicy(P3070)).toEqual([]);
    expect(validateAssessmentPolicy(P4060)).toEqual([]);
    expect(validateAssessmentPolicy({ version: 1, caMax: 30, examMax: 60 })).toHaveLength(1);
    expect(validateAssessmentPolicy({ version: 1, caMax: 50, examMax: 60 })).toHaveLength(1);
    expect(validateAssessmentPolicy({ version: 1, caMax: 30.5, examMax: 69.5 }).length).toBeGreaterThan(0);
    expect(validateAssessmentPolicy({ version: 1, caMax: -10, examMax: 110 }).length).toBeGreaterThan(0);
  });
});

describe('validateScore', () => {
  it.each([
    [Number.NaN, 'CA must be a number.'],
    [Number.POSITIVE_INFINITY, 'CA must be a number.'],
    ['20', 'CA must be a number.'],
    [null, 'CA must be a number.'],
    [-0, 'CA cannot be negative.'],
    [-1, 'CA cannot be negative.'],
    [12.5, 'CA must be a whole number.'],
    [31, 'CA cannot be more than 30.'],
  ])('refuses %o', (value, message) => {
    expect(validateScore(value, 30, 'CA')).toBe(message);
  });

  it('accepts zero and the exact maximum', () => {
    expect(validateScore(0, 30, 'CA')).toBeNull();
    expect(validateScore(30, 30, 'CA')).toBeNull();
  });
});

describe('computeResult', () => {
  const ungraded = { total: null, grade: null, point: null, passed: null };

  it('never treats a missing mark as zero', () => {
    expect(computeResult({ ca: null, exam: 50, remark: 'none' }, P3070, SCHEME)).toEqual({ ...ungraded, complete: false, errors: [] });
    expect(computeResult({ ca: 20, exam: null, remark: 'none' }, P3070, SCHEME)).toEqual({ ...ungraded, complete: false, errors: [] });
    expect(computeResult({ ca: null, exam: null, remark: 'none' }, P3070, SCHEME)).toEqual({ ...ungraded, complete: false, errors: [] });
  });

  it.each(['absent', 'incomplete', 'exempt', 'withdrawn'] as const)('a result marked %s is complete and carries no grade', (remark) => {
    expect(computeResult({ ca: null, exam: null, remark }, P3070, SCHEME)).toEqual({ ...ungraded, complete: true, errors: [] });
  });

  it('a remark with scores is an error', () => {
    const result = computeResult({ ca: 20, exam: null, remark: 'absent' }, P3070, SCHEME);
    expect(result).toMatchObject({ ...ungraded, complete: false });
    expect(result.errors).toHaveLength(1);
  });
});

describe('validateGradingScheme', () => {
  const withBands = (bands: GradingScheme['bands']): GradingScheme => ({ ...SCHEME, bands });
  const replace = (grade: string, patch: Partial<GradingScheme['bands'][number]>) =>
    withBands(SCHEME.bands.map((b) => (b.grade === grade ? { ...b, ...patch } : b)));

  it('accepts the demonstration scheme', () => {
    expect(validateGradingScheme(SCHEME)).toEqual([]);
  });

  it('catches an overlap, a gap, a bad start, a bad end, duplicate letters and an empty scheme', () => {
    expect(validateGradingScheme(replace('B', { max: 70 }))).toEqual(['Grades B and A overlap at 70.']);
    expect(validateGradingScheme(replace('F', { max: 38 }))).toEqual(['Marks 39 to 39 have no grade (between F and E).']);
    expect(validateGradingScheme(replace('F', { min: 1 }))[0]).toContain('must start at 0');
    expect(validateGradingScheme(replace('A', { max: 99 }))).toEqual(['The highest band must end at 100, not 99.']);
    expect(validateGradingScheme(replace('E', { grade: 'D' }))).toEqual(['Grade D appears more than once.']);
    expect(validateGradingScheme(withBands([]))).toEqual(['Add at least one grade band.']);
  });
});

describe('round2', () => {
  it.each([
    [2.345, 2.35],
    [3.675, 3.68],
    [1.005, 1.01],
    [3.375, 3.38],
    [2.344, 2.34],
  ])('rounds %f half up to %f', (value, expected) => {
    expect(round2(value)).toBe(expected);
  });

  // 87 quality points over 40 units is exactly 2.175 and must round half up.
  it('rounds a GPA of 87/40 (2.175) half up to 2.18', () => {
    expect(round2(87 / 40)).toBe(2.18);
  });
});

describe('summarizeScores', () => {
  const scored = (total: number): ScoredRow => {
    const band = gradeFor(total, SCHEME);
    return { total, grade: band.grade, passed: total >= SCHEME.passMark, remark: 'none' };
  };
  const rows: ScoredRow[] = [
    ...[75, 62, 55, 47, 41, 30, 39].map(scored),
    { total: null, grade: null, passed: null, remark: 'absent' },
    { total: null, grade: null, passed: null, remark: 'incomplete' },
    { total: null, grade: null, passed: null, remark: 'none' },
    { total: null, grade: null, passed: null, remark: 'none' },
  ];

  it('matches the hand-computed figures', () => {
    expect(summarizeScores(rows, SCHEME)).toEqual({
      count: 11,
      scored: 7,
      remarked: 2,
      missing: 2,
      sum: 349,
      average: 49.86,
      highest: 75,
      lowest: 30,
      passed: 5,
      failed: 2,
      passRate: 71.43,
      gradeDistribution: { A: 1, B: 1, C: 1, D: 1, E: 1, F: 2 },
    });
  });

  it('mergeStats equals summarizeScores over the concatenated rows', () => {
    const parts = [summarizeScores(rows.slice(0, 4), SCHEME), null, summarizeScores(rows.slice(4), SCHEME)];
    expect(mergeStats(parts)).toEqual(summarizeScores(rows, SCHEME));
  });
});

const row = (
  courseId: string,
  semesterId: string,
  semesterOrder: number,
  units: number,
  total: number | null,
  point: number | null,
  remark: GpaRow['remark'] = 'none',
): GpaRow => ({ courseId, semesterId, semesterOrder, units, total, point, passed: total === null ? null : total >= 40, remark });

describe('gpaTotals', () => {
  const rows = [
    row('c1', 's1', 1, 3, 72, 5),
    row('c2', 's1', 1, 3, 65, 4),
    row('c3', 's1', 1, 2, 35, 0), // F: units attempted, no quality points
    row('c4', 's1', 1, 0, 80, 5), // zero units: never in the GPA
    row('c5', 's1', 1, 3, null, null, 'absent'),
    row('c6', 's1', 1, 2, null, null, 'incomplete'),
    row('c7', 's1', 1, 1, null, null, 'exempt'),
    row('c8', 's1', 1, 3, null, null, 'withdrawn'),
  ];

  it('counts an F, and ignores zero-unit and remarked rows', () => {
    // quality points 15 + 12 + 0 = 27 over 8 units = 3.375; scores (72 + 65 + 35 + 80) / 4 = 63
    expect(gpaTotals(rows, { gpaEnabled: true, repeatPolicy: 'all_attempts' })).toEqual({
      courses: 8,
      unitsAttempted: 8,
      unitsPassed: 6,
      qualityPoints: 27,
      gpa: 3.38,
      averageScore: 63,
    });
  });

  it('reports no GPA when it is disabled, but still the average score', () => {
    expect(gpaTotals(rows, { gpaEnabled: false, repeatPolicy: 'all_attempts' })).toMatchObject({ gpa: null, averageScore: 63 });
  });
});

describe('academicRecord', () => {
  const rows = [
    // Semester 1: 15 + 12 + 0 + 6 = 33 points over 10 units
    row('mth101', 's1', 20251, 3, 72, 5),
    row('csc101', 's1', 20251, 3, 65, 4),
    row('phy101', 's1', 20251, 2, 35, 0),
    row('gst101', 's1', 20251, 2, 55, 3),
    // Semester 2: 9 + 20 + 4 = 33 points over 9 units
    row('mth102', 's2', 20252, 3, 52, 3),
    row('csc102', 's2', 20252, 4, 78, 5),
    row('phy102', 's2', 20252, 2, 46, 2),
    row('gst102', 's2', 20252, 2, null, null, 'absent'),
    // Semester 3: 8 + 3 + 15 = 26 points over 8 units; phy101 is repeated
    row('phy101', 's3', 20261, 2, 63, 4),
    row('csc201', 's3', 20261, 3, 42, 1),
    row('mth201', 's3', 20261, 3, 80, 5),
  ];

  it('gives exact GPA and CGPA per semester when every attempt counts', () => {
    const record = academicRecord(rows, { gpaEnabled: true, repeatPolicy: 'all_attempts' });
    expect(record.map((r) => r.semesterId)).toEqual(['s1', 's2', 's3']);
    expect(record[0]).toMatchObject({ unitsAttempted: 10, unitsPassed: 8, qualityPoints: 33, gpa: 3.3, averageScore: 56.75, cumulativeUnits: 10, cgpa: 3.3 });
    expect(record[1]).toMatchObject({ courses: 4, unitsAttempted: 9, unitsPassed: 9, qualityPoints: 33, gpa: 3.67, averageScore: 58.67, cumulativeUnits: 19, cumulativeUnitsPassed: 17, cumulativeQualityPoints: 66, cgpa: 3.47 });
    // 92 points over 27 units
    expect(record[2]).toMatchObject({ unitsAttempted: 8, qualityPoints: 26, gpa: 3.25, averageScore: 61.67, cumulativeUnits: 27, cumulativeUnitsPassed: 25, cumulativeQualityPoints: 92, cgpa: 3.41 });
  });

  it('drops the failed first attempt of a repeated course under best_attempt', () => {
    const record = academicRecord(rows, { gpaEnabled: true, repeatPolicy: 'best_attempt' });
    expect(record.map((r) => r.cgpa)).toEqual([3.3, 3.47, 3.68]); // 92 points over 25 units
    expect(record[2]).toMatchObject({ gpa: 3.25, cumulativeUnits: 25, cumulativeUnitsPassed: 25, cumulativeQualityPoints: 92 });
  });

  it('puts unsorted input into semester order with the same figures', () => {
    const policy = { gpaEnabled: true, repeatPolicy: 'all_attempts' } as const;
    const shuffled = [rows[9], rows[4], rows[0], rows[10], rows[7], rows[2], rows[5], rows[8], rows[1], rows[6], rows[3]];
    expect(academicRecord(shuffled, policy)).toEqual(academicRecord(rows, policy));
  });
});

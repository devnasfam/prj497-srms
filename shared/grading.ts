/**
 * The grading engine. Pure functions, no I/O: the server uses them to compute
 * the authoritative total and grade, and the browser uses the same functions
 * only to preview what the server will compute.
 */

export interface AssessmentPolicy {
  version: number;
  /** Maximum continuous assessment mark, e.g. 30 or 40. */
  caMax: number;
  /** Maximum examination mark, e.g. 70 or 60. */
  examMax: number;
}

export interface GradeBand {
  /** Inclusive whole-number bounds. */
  min: number;
  max: number;
  grade: string;
  point: number;
}

export interface GradingScheme {
  version: number;
  name: string;
  bands: GradeBand[];
  /** Lowest total that counts as a pass. */
  passMark: number;
  /** False for an institution that reports percentages only, with no credit-unit GPA. */
  gpaEnabled: boolean;
}

/**
 * Why a result has no ordinary score. A missing mark is never silently zero:
 * it is either still outstanding ('none' with null scores) or carries a code.
 */
export const REMARKS = ['none', 'absent', 'incomplete', 'exempt', 'withdrawn'] as const;
export type Remark = (typeof REMARKS)[number];

export const REMARK_LABEL: Record<Remark, string> = {
  none: 'Scored',
  absent: 'Absent (ABS)',
  incomplete: 'Incomplete (INC)',
  exempt: 'Exempt (EXM)',
  withdrawn: 'Withdrawn (W)',
};

export const REMARK_CODE: Record<Remark, string> = {
  none: '',
  absent: 'ABS',
  incomplete: 'INC',
  exempt: 'EXM',
  withdrawn: 'W',
};

/** Demonstration defaults. Labelled as such wherever they are shown. */
export const DEMO_ASSESSMENT_POLICY: AssessmentPolicy = { version: 1, caMax: 30, examMax: 70 };

export const DEMO_GRADING_SCHEME: GradingScheme = {
  version: 1,
  name: 'Demonstration five-point scale',
  passMark: 40,
  gpaEnabled: true,
  bands: [
    { min: 70, max: 100, grade: 'A', point: 5 },
    { min: 60, max: 69, grade: 'B', point: 4 },
    { min: 50, max: 59, grade: 'C', point: 3 },
    { min: 45, max: 49, grade: 'D', point: 2 },
    { min: 40, max: 44, grade: 'E', point: 1 },
    { min: 0, max: 39, grade: 'F', point: 0 },
  ],
};

export const TOTAL_MARKS = 100;

export function validateAssessmentPolicy(policy: AssessmentPolicy): string[] {
  const errors: string[] = [];
  for (const [label, value] of [
    ['Continuous assessment', policy.caMax],
    ['Examination', policy.examMax],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) errors.push(`${label} maximum must be a whole number, zero or more.`);
  }
  if (errors.length === 0 && policy.caMax + policy.examMax !== TOTAL_MARKS) {
    errors.push(`Continuous assessment and examination must add up to ${TOTAL_MARKS}, not ${policy.caMax + policy.examMax}.`);
  }
  return errors;
}

/** A scheme is valid when its bands cover every whole mark from 0 to 100 exactly once. */
export function validateGradingScheme(scheme: GradingScheme): string[] {
  const errors: string[] = [];
  if (scheme.bands.length === 0) return ['Add at least one grade band.'];

  const seen = new Set<string>();
  for (const band of scheme.bands) {
    const label = band.grade.trim() || '(unnamed)';
    if (!band.grade.trim()) errors.push('Every band needs a grade letter.');
    if (seen.has(label)) errors.push(`Grade ${label} appears more than once.`);
    seen.add(label);
    if (!Number.isInteger(band.min) || !Number.isInteger(band.max)) errors.push(`Grade ${label}: bounds must be whole numbers.`);
    if (band.min > band.max) errors.push(`Grade ${label}: the lower bound is above the upper bound.`);
    if (!Number.isFinite(band.point) || band.point < 0) errors.push(`Grade ${label}: grade point must be zero or more.`);
  }
  if (errors.length) return errors;

  const sorted = [...scheme.bands].sort((a, b) => a.min - b.min);
  if (sorted[0].min !== 0) errors.push(`Marks below ${sorted[0].min} have no grade. The lowest band must start at 0.`);
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const next = sorted[i];
    if (next.min <= prev.max) errors.push(`Grades ${prev.grade} and ${next.grade} overlap at ${next.min}.`);
    else if (next.min !== prev.max + 1) errors.push(`Marks ${prev.max + 1} to ${next.min - 1} have no grade (between ${prev.grade} and ${next.grade}).`);
  }
  const top = sorted[sorted.length - 1];
  if (top.max !== TOTAL_MARKS) errors.push(`The highest band must end at ${TOTAL_MARKS}, not ${top.max}.`);
  if (!Number.isInteger(scheme.passMark) || scheme.passMark < 0 || scheme.passMark > TOTAL_MARKS) {
    errors.push('The pass mark must be a whole number from 0 to 100.');
  }
  return errors;
}

/** Marks are whole numbers. Returns an error message, or null when the mark is acceptable. */
export function validateScore(value: unknown, max: number, label: string): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return `${label} must be a number.`;
  if (Object.is(value, -0) || value < 0) return `${label} cannot be negative.`;
  if (!Number.isInteger(value)) return `${label} must be a whole number.`;
  if (value > max) return `${label} cannot be more than ${max}.`;
  return null;
}

export function gradeFor(total: number, scheme: GradingScheme): GradeBand {
  const band = scheme.bands.find((b) => total >= b.min && total <= b.max);
  if (!band) throw new Error(`No grade band covers a total of ${total}.`);
  return band;
}

export interface ScoreEntry {
  ca: number | null;
  exam: number | null;
  remark: Remark;
}

export interface ComputedResult {
  total: number | null;
  grade: string | null;
  point: number | null;
  passed: boolean | null;
  /** True when the entry is ready to submit: fully scored, or carrying a remark code. */
  complete: boolean;
  errors: string[];
}

const EMPTY: Omit<ComputedResult, 'complete' | 'errors'> = { total: null, grade: null, point: null, passed: null };

/**
 * The one place a total and a grade are derived. An entry with a remark code
 * carries no scores and no grade. An ordinary entry is graded only when both
 * components are present and valid.
 */
export function computeResult(entry: ScoreEntry, policy: AssessmentPolicy, scheme: GradingScheme): ComputedResult {
  if (entry.remark !== 'none') {
    const errors = entry.ca !== null || entry.exam !== null ? ['Clear the scores, or remove the remark: a result cannot carry both.'] : [];
    return { ...EMPTY, complete: errors.length === 0, errors };
  }

  const errors: string[] = [];
  if (entry.ca !== null) {
    const error = validateScore(entry.ca, policy.caMax, 'CA');
    if (error) errors.push(error);
  }
  if (entry.exam !== null) {
    const error = validateScore(entry.exam, policy.examMax, 'Exam');
    if (error) errors.push(error);
  }
  if (errors.length || entry.ca === null || entry.exam === null) return { ...EMPTY, complete: false, errors };

  const total = entry.ca + entry.exam;
  const band = gradeFor(total, scheme);
  return { total, grade: band.grade, point: band.point, passed: total >= scheme.passMark, complete: true, errors };
}

/** Round half up to two decimal places. */
export function round2(value: number): number {
  // toPrecision absorbs the binary error (2.175 * 100 is 217.49999999999997) before rounding.
  return Math.round(Number((value * 100).toPrecision(12))) / 100;
}

import { computeResult, type ComputedResult, type Remark } from '@shared/grading';
import type { OfferingDoc, ResultDoc } from '@shared/models';

/** What the lecturer has typed: raw text, so an invalid entry can be shown and explained. */
export interface Entry {
  ca: string;
  exam: string;
  remark: Remark;
}

export interface ScoreRow {
  result: ResultDoc;
  entry: Entry;
  /** Preview only: the server computes the stored total and grade. */
  preview: ComputedResult;
  state: 'complete' | 'missing' | 'invalid';
  changed: boolean;
}

const markText = (mark: number | null) => (mark === null ? '' : String(mark));
export const toEntry = (score: { ca: number | null; exam: number | null; remark: Remark }): Entry => ({
  ca: markText(score.ca),
  exam: markText(score.exam),
  remark: score.remark,
});

/** Empty text is "no mark yet"; anything that is not a plain number is NaN, which validation rejects. */
export function parseMark(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  return /^-?\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

export const parseEntry = (entry: Entry) => ({ ca: parseMark(entry.ca), exam: parseMark(entry.exam), remark: entry.remark });

export function previewEntry(entry: Entry, offering: OfferingDoc): Pick<ScoreRow, 'preview' | 'state'> {
  const preview = computeResult(parseEntry(entry), offering.assessmentPolicy, offering.gradingScheme);
  return { preview, state: preview.errors.length ? 'invalid' : preview.complete ? 'complete' : 'missing' };
}

export function buildRows(results: ResultDoc[], edits: Record<string, Entry>, offering: OfferingDoc): ScoreRow[] {
  return results.map((result) => {
    const entry = edits[result.studentId] ?? toEntry(result);
    const parsed = parseEntry(entry);
    const changed = parsed.ca !== result.ca || parsed.exam !== result.exam || parsed.remark !== result.remark;
    return { result, entry, changed, ...previewEntry(entry, offering) };
  });
}

const csvCell = (value: string | number | null) => `"${String(value ?? '').replace(/"/g, '""')}"`;

/** The class sheet as saved on the server. */
export function downloadClassSheet(offering: OfferingDoc, results: ResultDoc[]) {
  const lines = [
    ['Reg No', 'Student', 'CA', 'Exam', 'Total', 'Grade', 'Remark'],
    ...results.map((r) => [r.regNo, r.studentName, r.ca, r.exam, r.total, r.grade, r.remark === 'none' ? '' : r.remark]),
  ].map((line) => line.map(csvCell).join(','));
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${offering.courseCode}-${offering.semesterId}-class-sheet.csv`.replace(/\s+/g, '-');
  link.click();
  URL.revokeObjectURL(url);
}

/** Small things the officer pages share: queries, table columns, CSV and durations. */
import { Link } from 'react-router-dom';
import { orderBy, where } from 'firebase/firestore';
import { COLLECTIONS, type DepartmentDoc, type OfferingDoc, type SemesterDoc } from '@shared/models';
import { BATCH_STATUSES, type BatchStatus } from '@shared/workflow';
import { countDocs, listDocs } from '@/lib/data';
import { EMPTY, formatDate, formatNumber } from '@/lib/format';
import { StatusBadge, type Column } from '@/ui';

export const LIST_LIMIT = 200;

type DateField = 'submittedAt' | 'approvedAt' | 'publishedAt';

/** Offerings in one status, newest first by the given date. */
export const offeringsByStatus = (status: BatchStatus, dateField: DateField = 'submittedAt') =>
  listDocs<OfferingDoc>(COLLECTIONS.offerings, [where('status', '==', status), orderBy(dateField, 'desc')], { pageSize: LIST_LIMIT }).then((page) => page.items);

/** Every offering of one semester, by course code. */
export const offeringsOfSemester = (semesterId: string) =>
  listDocs<OfferingDoc>(COLLECTIONS.offerings, [where('semesterId', '==', semesterId), orderBy('courseCode')], { pageSize: LIST_LIMIT }).then((page) => page.items);

export const draftsOfSemester = (semesterId: string) =>
  listDocs<OfferingDoc>(COLLECTIONS.offerings, [where('semesterId', '==', semesterId), where('status', '==', 'draft')], { pageSize: LIST_LIMIT }).then((page) => page.items);

export const listSemesters = () =>
  listDocs<SemesterDoc>(COLLECTIONS.semesters, [orderBy('order', 'desc')], { pageSize: 50 }).then((page) => page.items);

export const departmentNames = async () => {
  const page = await listDocs<DepartmentDoc>(COLLECTIONS.departments, [], { pageSize: LIST_LIMIT });
  return Object.fromEntries(page.items.map((d) => [d.id, d.name])) as Record<string, string>;
};

export async function countByStatus(): Promise<Record<BatchStatus, number>> {
  const counts = await Promise.all(BATCH_STATUSES.map((status) => countDocs(COLLECTIONS.offerings, [where('status', '==', status)])));
  return Object.fromEntries(BATCH_STATUSES.map((status, index) => [status, counts[index]])) as Record<BatchStatus, number>;
}

export const oldestFirst = (rows: OfferingDoc[]) => [...rows].sort((a, b) => (a.submittedAt ?? 0) - (b.submittedAt ?? 0));

export const completeScores = (o: OfferingDoc) => (o.stats ? o.stats.scored + o.stats.remarked : null);

export const reviewPath = (o: OfferingDoc) => `/officer/reviews/${o.id}`;

export const offeringColumns: Column<OfferingDoc>[] = [
  {
    key: 'course',
    header: 'Course',
    cell: (o) => (
      <div className="min-w-40">
        <Link to={reviewPath(o)} className="font-medium text-ink hover:underline" onClick={(event) => event.stopPropagation()}>{o.courseCode}</Link>
        <div className="text-xs text-ink-muted">{o.courseTitle}</div>
      </div>
    ),
  },
  { key: 'lecturers', header: 'Lecturer', cell: (o) => o.lecturerNames.join(', '), hideBelow: 'md' },
  { key: 'session', header: 'Session', cell: (o) => o.sessionName, hideBelow: 'lg' },
  { key: 'semester', header: 'Semester', cell: (o) => o.semesterName, hideBelow: 'lg' },
  { key: 'students', header: 'Students', align: 'right', cell: (o) => formatNumber(o.enrollmentCount) },
  { key: 'complete', header: 'Complete', align: 'right', cell: (o) => formatNumber(completeScores(o)), hideBelow: 'sm' },
  { key: 'missing', header: 'Missing', align: 'right', cell: (o) => <span className={o.stats?.missing ? 'text-danger' : undefined}>{formatNumber(o.stats?.missing)}</span> },
  { key: 'submitted', header: 'Submitted', cell: (o) => <span className="num whitespace-nowrap">{formatDate(o.submittedAt)}</span>, hideBelow: 'sm' },
  { key: 'status', header: 'Status', cell: (o) => <StatusBadge status={o.status} /> },
];

/** "3.5 hours" or "2.1 days". */
export function formatDuration(millis: number | null): string {
  if (millis === null) return EMPTY;
  const hours = millis / 3_600_000;
  if (hours < 1) return `${Math.max(1, Math.round(millis / 60_000))} min`;
  return hours < 48 ? `${hours.toFixed(1)} hours` : `${(hours / 24).toFixed(1)} days`;
}

type Cell = string | number | null | undefined;

export function toCsv(headers: string[], rows: Cell[][]): string {
  const escape = (value: Cell) => {
    const text = value === null || value === undefined ? '' : String(value);
    // A leading = + - @ would run as a formula in a spreadsheet.
    const safe = /^[=+\-@]/.test(text) && typeof value !== 'number' ? `'${text}` : text;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

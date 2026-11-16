import type { ReactNode } from 'react';
import type { RegistrationDoc, ResultDoc } from '@shared/models';
import { formatNumber, formatScore } from '@/lib/format';
import { Alert, Badge, Button, DataTable, Skeleton, cx, type Column } from '@/ui';
import { gradeText, qualityPoints } from './useStudentData';

export function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Alert tone="danger" title="Could not load your record" action={<Button size="sm" variant="secondary" onClick={retry}>Try again</Button>}>
      {error.message}
    </Alert>
  );
}

export interface Stat {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}

const BAND_COLS: Record<number, string> = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' };

/** One ledger band: a single surface, figures divided by hairlines. */
export function StatBand({ items, loading, label }: { items: Stat[]; loading?: boolean; label: string }) {
  return (
    <dl aria-label={label} className={cx('grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line shadow-card', BAND_COLS[Math.min(items.length, 4)])}>
      {items.map((item, index) => (
        <div key={item.label} className={cx('min-w-0 bg-surface px-5 py-4', items.length % 2 === 1 && index === items.length - 1 && 'col-span-2 lg:col-span-1')}>
          <dt className="truncate text-sm text-ink-muted">{item.label}</dt>
          <dd className="mt-1">
            {loading ? <Skeleton className="h-8 w-16" /> : <span className="num block text-2xl leading-8 font-semibold tracking-tight text-ink">{item.value}</span>}
            {item.hint && !loading && <span className="mt-0.5 block truncate text-xs text-ink-muted">{item.hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** "8 of 10" with the second figure quieter. */
export function OutOf({ value, total }: { value: number | null | undefined; total: number | null | undefined }) {
  return (
    <>
      {formatNumber(value)} <span className="text-base font-normal text-ink-muted">of {formatNumber(total)}</span>
    </>
  );
}

type ResultRow = { kind: 'result'; id: string; result: ResultDoc } | { kind: 'total'; id: string; courses: number; units: number; qualityPoints: number | null };

const strong = (value: ReactNode) => <span className="font-semibold text-ink">{value}</span>;

const RESULT_COLUMNS: Column<ResultRow>[] = [
  { key: 'code', header: 'Code', width: 'sm:w-32', cell: (r) => (r.kind === 'total' ? strong('Total') : <span className="font-medium whitespace-nowrap">{r.result.courseCode}</span>) },
  {
    key: 'title',
    header: 'Title',
    cell: (r) =>
      r.kind === 'total'
        ? <span className="num text-ink-muted">{r.courses} {r.courses === 1 ? 'course' : 'courses'}</span>
        : <span className="block max-w-[22rem] truncate" title={r.result.courseTitle}>{r.result.courseTitle}</span>,
  },
  { key: 'units', header: 'Units', width: 'sm:w-20', align: 'right', cell: (r) => (r.kind === 'total' ? strong(formatNumber(r.units)) : r.result.units) },
  { key: 'ca', header: 'CA', width: 'sm:w-20', align: 'right', cell: (r) => (r.kind === 'total' ? '' : formatScore(r.result.ca)) },
  { key: 'exam', header: 'Exam', width: 'sm:w-20', align: 'right', cell: (r) => (r.kind === 'total' ? '' : formatScore(r.result.exam)) },
  { key: 'total', header: 'Total', width: 'sm:w-20', align: 'right', cell: (r) => (r.kind === 'total' ? '' : <span className="font-medium">{formatScore(r.result.total)}</span>) },
  { key: 'grade', header: 'Grade', width: 'sm:w-24', align: 'center', cell: (r) => (r.kind === 'total' ? '' : <span className="font-medium">{gradeText(r.result)}</span>) },
  { key: 'point', header: 'Point', width: 'sm:w-20', align: 'right', cell: (r) => (r.kind === 'total' ? '' : formatScore(r.result.point)) },
  { key: 'qp', header: 'Quality points', width: 'sm:w-36', align: 'right', cell: (r) => (r.kind === 'total' ? strong(formatNumber(r.qualityPoints)) : formatNumber(qualityPoints(r.result))) },
];
const SCORE_ONLY_COLUMNS = RESULT_COLUMNS.filter((c) => c.key !== 'point' && c.key !== 'qp');

/** Published results with a totals row. Without GPA the point columns are left out. */
export function ResultsTable({ rows, loading, caption, gpa = true }: { rows: ResultDoc[] | undefined; loading?: boolean; caption: string; gpa?: boolean }) {
  const pointed = rows?.filter((r) => r.point !== null) ?? [];
  const body: ResultRow[] | undefined = rows && [
    ...rows.map((result): ResultRow => ({ kind: 'result', id: result.id, result })),
    ...(rows.length > 0
      ? [{
          kind: 'total' as const,
          id: 'total',
          courses: rows.length,
          units: rows.reduce((n, r) => n + r.units, 0),
          qualityPoints: pointed.length > 0 ? pointed.reduce((n, r) => n + r.units * (r.point ?? 0), 0) : null,
        }]
      : []),
  ];
  return (
    <DataTable
      columns={gpa ? RESULT_COLUMNS : SCORE_ONLY_COLUMNS}
      rows={body}
      loading={loading}
      rowKey={(r) => r.id}
      caption={caption}
      empty={<p className="p-6 text-center text-sm text-ink-muted">No published results for this semester yet.</p>}
    />
  );
}

/** Registered courses with whether each result is published. Never shows a score. */
export function CourseStatusTable({ rows, publishedIds, caption }: { rows: RegistrationDoc[] | undefined; publishedIds: Set<string>; caption: string }) {
  const columns: Column<RegistrationDoc>[] = [
    { key: 'code', header: 'Code', cell: (r) => <span className="font-medium whitespace-nowrap">{r.courseCode}</span> },
    { key: 'title', header: 'Title', cell: (r) => <span className="block max-w-[22rem] truncate" title={r.courseTitle}>{r.courseTitle}</span> },
    { key: 'units', header: 'Units', align: 'right', cell: (r) => r.units },
    {
      key: 'status',
      header: 'Result',
      cell: (r) =>
        r.status === 'withdrawn' ? <Badge tone="neutral">Withdrawn</Badge>
        : publishedIds.has(r.id) ? <Badge tone="success">Published</Badge>
        : <Badge tone="warning">Not yet published</Badge>,
    },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption={caption} />;
}

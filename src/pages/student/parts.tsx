import type { RegistrationDoc, ResultDoc } from '@shared/models';
import { formatScore } from '@/lib/format';
import { Alert, Badge, Button, DataTable, type Column } from '@/ui';
import { gradeText } from './useStudentData';

export function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Alert tone="danger" title="Could not load your record" action={<Button size="sm" variant="secondary" onClick={retry}>Try again</Button>}>
      {error.message}
    </Alert>
  );
}

const RESULT_COLUMNS: Column<ResultDoc>[] = [
  { key: 'code', header: 'Code', cell: (r) => <span className="font-medium whitespace-nowrap">{r.courseCode}</span> },
  { key: 'title', header: 'Title', cell: (r) => r.courseTitle },
  { key: 'units', header: 'Units', align: 'right', cell: (r) => r.units },
  { key: 'ca', header: 'CA', align: 'right', cell: (r) => formatScore(r.ca) },
  { key: 'exam', header: 'Exam', align: 'right', cell: (r) => formatScore(r.exam) },
  { key: 'total', header: 'Total', align: 'right', cell: (r) => <span className="font-medium">{formatScore(r.total)}</span> },
  { key: 'grade', header: 'Grade', align: 'center', cell: (r) => <span className="font-medium">{gradeText(r)}</span> },
  { key: 'point', header: 'Point', align: 'right', cell: (r) => formatScore(r.point) },
];

export function ResultsTable({ rows, loading, caption }: { rows: ResultDoc[] | undefined; loading?: boolean; caption: string }) {
  return (
    <DataTable
      columns={RESULT_COLUMNS}
      rows={rows}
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
    { key: 'title', header: 'Title', cell: (r) => r.courseTitle },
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

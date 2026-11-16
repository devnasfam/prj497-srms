import { FileClock } from 'lucide-react';
import { orderBy, where } from 'firebase/firestore';
import { COLLECTIONS, type CorrectionDoc, type CorrectionStatus, type ScoreSnapshot } from '@shared/models';
import { REMARK_CODE } from '@shared/grading';
import { useProfile } from '@/auth/context';
import { listDocs, useAsync } from '@/lib/data';
import { EMPTY, formatDate, formatScore } from '@/lib/format';
import { Alert, Badge, Card, DataTable, EmptyState, PageHeader, type Column, type Tone } from '@/ui';

const TONE: Record<CorrectionStatus, Tone> = { pending: 'warning', approved: 'success', rejected: 'danger' };
const LABEL: Record<CorrectionStatus, string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

function Score({ score }: { score: ScoreSnapshot }) {
  if (score.remark !== 'none') return <span className="num">{REMARK_CODE[score.remark]}</span>;
  return (
    <span className="num whitespace-nowrap">
      {formatScore(score.ca)} + {formatScore(score.exam)} = {formatScore(score.total)} {score.grade && `(${score.grade})`}
    </span>
  );
}

const columns: Column<CorrectionDoc>[] = [
  { key: 'student', header: 'Student', cell: (c) => (<><span className="font-medium">{c.studentName}</span><span className="num block text-ink-muted">{c.regNo}</span></>) },
  { key: 'course', header: 'Course', cell: (c) => c.courseCode },
  { key: 'original', header: 'Original', cell: (c) => <Score score={c.original} /> },
  { key: 'proposed', header: 'Proposed', cell: (c) => <Score score={c.proposed} /> },
  { key: 'status', header: 'Status', cell: (c) => <Badge tone={TONE[c.status]}>{LABEL[c.status]}</Badge> },
  { key: 'requested', header: 'Requested', cell: (c) => formatDate(c.requestedAt), hideBelow: 'md' },
  { key: 'reason', header: 'Reason', cell: (c) => <span className="block max-w-xs whitespace-normal">{c.reason}</span>, hideBelow: 'lg' },
  { key: 'comment', header: 'Officer comment', cell: (c) => <span className="block max-w-xs whitespace-normal">{c.reviewComment || EMPTY}</span> },
];

export default function Corrections() {
  const { uid } = useProfile();
  const corrections = useAsync(`lecturer-corrections:${uid}`, async () => {
    const page = await listDocs<CorrectionDoc>(
      COLLECTIONS.corrections,
      [where('lecturerUids', 'array-contains', uid), orderBy('requestedAt', 'desc')],
      { pageSize: 100 },
    );
    return page.items;
  });

  return (
    <>
      <PageHeader title="Corrections" description="Requests to change published results. Scores read CA + Exam = Total." />
      {corrections.error && <Alert tone="danger" title="Could not load corrections" className="mb-6">{corrections.error.message}</Alert>}
      <Card padded={false}>
        <DataTable
          caption="Correction requests"
          columns={columns}
          rows={corrections.error ? [] : corrections.data}
          loading={corrections.loading && !corrections.data}
          rowKey={(c) => c.id}
          empty={<EmptyState icon={FileClock} title="No correction requests" body="To request one, open a published course and choose Request correction on a student." />}
        />
      </Card>
    </>
  );
}

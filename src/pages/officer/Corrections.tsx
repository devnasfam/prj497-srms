import { useState } from 'react';
import { orderBy, where } from 'firebase/firestore';
import { REMARK_CODE } from '@shared/grading';
import { COLLECTIONS, type CorrectionDoc, type CorrectionStatus, type ScoreSnapshot } from '@shared/models';
import { listDocs, useAction, useAsync } from '@/lib/data';
import { EMPTY, formatDate, formatScore } from '@/lib/format';
import { Badge, Button, Card, ConfirmDialog, DataTable, EmptyState, PageHeader, Tabs, useTabParam, type Column } from '@/ui';
import { ErrorAlert } from './ErrorAlert';
import { LIST_LIMIT } from './shared';

const TAB_IDS = ['pending', 'decided'] as const;

const byStatus = (status: CorrectionStatus) =>
  listDocs<CorrectionDoc>(COLLECTIONS.corrections, [where('status', '==', status), orderBy('requestedAt', 'desc')], { pageSize: LIST_LIMIT }).then((page) => page.items);

const loadDecided = async () => {
  const [approved, rejected] = await Promise.all([byStatus('approved'), byStatus('rejected')]);
  return [...approved, ...rejected].sort((a, b) => b.requestedAt - a.requestedAt);
};

function Snapshot({ value }: { value: ScoreSnapshot }) {
  if (value.remark !== 'none') return <span>{REMARK_CODE[value.remark]}</span>;
  return (
    <span className="num whitespace-nowrap">
      {formatScore(value.ca)} + {formatScore(value.exam)} = <span className="font-medium">{formatScore(value.total)}</span> {value.grade ?? ''}
    </span>
  );
}

export default function Corrections() {
  const [tab, setTab] = useTabParam(TAB_IDS);
  const [deciding, setDeciding] = useState<{ correction: CorrectionDoc; approve: boolean } | null>(null);
  const list = useAsync(`officer:corrections:${tab}`, () => (tab === 'pending' ? byStatus('pending') : loadDecided()));
  const decide = useAction('corrections.decide', { successMessage: 'Decision recorded.' });

  const columns: Column<CorrectionDoc>[] = [
    {
      key: 'student',
      header: 'Student',
      cell: (c) => (
        <div className="min-w-36">
          <div className="font-medium text-ink">{c.studentName}</div>
          <div className="num text-xs text-ink-muted">{c.regNo}</div>
        </div>
      ),
    },
    { key: 'course', header: 'Course', cell: (c) => <span title={c.courseTitle} className="whitespace-nowrap">{c.courseCode}</span> },
    { key: 'original', header: 'Original', cell: (c) => <Snapshot value={c.original} /> },
    { key: 'proposed', header: 'Proposed', cell: (c) => <Snapshot value={c.proposed} /> },
    { key: 'reason', header: 'Reason', cell: (c) => <div className="max-w-xs min-w-40 text-ink-soft">{c.reason}</div> },
    {
      key: 'requester',
      header: 'Requested by',
      cell: (c) => (
        <div className="min-w-28">
          <div>{c.requestedByName}</div>
          <div className="num text-xs text-ink-muted">{formatDate(c.requestedAt)}</div>
        </div>
      ),
    },
    tab === 'pending'
      ? {
          key: 'actions',
          header: 'Decision',
          cell: (c) => (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setDeciding({ correction: c, approve: true })}>Approve</Button>
              <Button size="sm" variant="secondary" onClick={() => setDeciding({ correction: c, approve: false })}>Reject</Button>
            </div>
          ),
        }
      : {
          key: 'decision',
          header: 'Decision',
          cell: (c) => (
            <div className="min-w-32">
              <Badge tone={c.status === 'approved' ? 'success' : 'danger'}>{c.status === 'approved' ? 'Approved' : 'Rejected'}</Badge>
              <div className="num mt-1 text-xs text-ink-muted">{c.reviewedByName ?? EMPTY}, {formatDate(c.reviewedAt)}</div>
              {c.reviewComment && <div className="text-xs text-ink-soft">{c.reviewComment}</div>}
            </div>
          ),
        },
  ];

  const target = deciding?.correction;

  return (
    <>
      <PageHeader title="Corrections" description="Requests to change a published result." />
      <Tabs label="Correction status" value={tab} onChange={setTab} tabs={[{ id: 'pending', label: 'Pending' }, { id: 'decided', label: 'Decided' }]} />
      <ErrorAlert error={list.error} />
      <Card padded={false}>
        <DataTable
          columns={columns}
          rows={list.data}
          loading={list.loading}
          rowKey={(c) => c.id}
          empty={<EmptyState title={tab === 'pending' ? 'No pending corrections' : 'No decided corrections'} body="Lecturers request corrections to published results." />}
        />
      </Card>

      <ConfirmDialog
        open={deciding !== null}
        onClose={() => setDeciding(null)}
        title={deciding?.approve ? 'Approve this correction?' : 'Reject this correction?'}
        body={
          target && (
            <>
              {target.studentName} ({target.regNo}), {target.courseCode}.{' '}
              {deciding?.approve ? 'The published result changes to the proposed scores and the student record is rebuilt.' : 'The published result stays as it is.'}
            </>
          )
        }
        confirmLabel={deciding?.approve ? 'Approve' : 'Reject'}
        tone={deciding?.approve ? 'primary' : 'danger'}
        reason={{ label: 'Comment', required: !deciding?.approve, minLength: 5 }}
        onConfirm={async (comment) => {
          if (!deciding) return;
          await decide.call({ correctionId: deciding.correction.id, approve: deciding.approve, comment });
          list.reload();
        }}
      />
    </>
  );
}

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { orderBy, where } from 'firebase/firestore';
import { REMARK_CODE } from '@shared/grading';
import { COLLECTIONS, MAX_CLASS_SIZE, type AuditLogDoc, type OfferingDoc, type ResultDoc } from '@shared/models';
import { getDocById, listDocs, useAction, useAsync } from '@/lib/data';
import { formatDateTime, formatNumber, formatScore } from '@/lib/format';
import { Alert, Button, ButtonLink, Card, CardHeader, ConfirmDialog, DataTable, EmptyState, PageHeader, Skeleton, StatusBadge, type Column } from '@/ui';
import { ErrorAlert } from './ErrorAlert';
import { VerificationPanel } from './ReviewChecks';

const resultColumns: Column<ResultDoc>[] = [
  { key: 'regNo', header: 'Reg. no.', cell: (r) => <span className="num whitespace-nowrap">{r.regNo}</span> },
  { key: 'name', header: 'Student', cell: (r) => r.studentName },
  { key: 'ca', header: 'CA', align: 'right', cell: (r) => formatScore(r.ca) },
  { key: 'exam', header: 'Exam', align: 'right', cell: (r) => formatScore(r.exam) },
  { key: 'total', header: 'Total', align: 'right', cell: (r) => <span className="font-medium">{formatScore(r.total)}</span> },
  { key: 'grade', header: 'Grade', align: 'center', cell: (r) => r.grade ?? '–' },
  { key: 'remark', header: 'Remark', cell: (r) => REMARK_CODE[r.remark] || '–' },
];

export default function ReviewDetail() {
  const { offeringId = '' } = useParams();
  const [dialog, setDialog] = useState<'approve' | 'return' | null>(null);

  const offering = useAsync(`officer:review:${offeringId}`, () => getDocById<OfferingDoc>(COLLECTIONS.offerings, offeringId));
  const results = useAsync(`officer:review:${offeringId}:results`, () =>
    listDocs<ResultDoc>(COLLECTIONS.results, [where('offeringId', '==', offeringId), orderBy('regNo')], { pageSize: MAX_CLASS_SIZE }).then((page) => page.items));
  const history = useAsync(`officer:review:${offeringId}:history`, async () => {
    const page = await listDocs<AuditLogDoc>(COLLECTIONS.auditLogs, [where('scope', '==', 'results'), orderBy('at', 'desc')], { pageSize: 100 });
    return page.items.filter((log) => log.targetId === offeringId);
  });

  const startReview = useAction('results.startReview', { successMessage: 'Review started.' });
  const approve = useAction('results.approve', { successMessage: 'Results approved.' });
  const sendBack = useAction('results.return', { successMessage: 'Returned to the lecturer.' });
  const reloadAll = () => {
    offering.reload();
    results.reload();
    history.reload();
  };

  const o = offering.data;
  const crumbs = [{ label: 'Reviews', to: '/officer/reviews' }, { label: o?.courseCode ?? 'Batch' }];

  if (o === undefined && !offering.error) {
    return (
      <>
        <PageHeader title="Review" breadcrumbs={crumbs} />
        <Skeleton className="mb-4 h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </>
    );
  }
  if (!o) {
    return (
      <>
        <PageHeader title="Review" breadcrumbs={crumbs} />
        <ErrorAlert error={offering.error} />
        {!offering.error && <EmptyState title="Batch not found" body="This result batch does not exist." action={<ButtonLink to="/officer/reviews">Back to reviews</ButtonLink>} />}
      </>
    );
  }

  const details: [string, string][] = [
    ['Lecturer', o.lecturerNames.join(', ') || '–'],
    ['Session', `${o.sessionName}, ${o.semesterName}`],
    ['Students', formatNumber(o.enrollmentCount)],
    ['Version', o.version ? String(o.version) : '–'],
    ['Submitted by', o.submittedByName ?? '–'],
    ['Submitted', formatDateTime(o.submittedAt)],
    ['Reviewed by', o.reviewedByName ?? '–'],
    ['Reviewed', formatDateTime(o.reviewedAt)],
  ];

  return (
    <>
      <PageHeader
        title={`${o.courseCode} ${o.courseTitle}`}
        description={<StatusBadge status={o.status} />}
        breadcrumbs={crumbs}
        actions={
          <>
            {o.status === 'submitted' && (
              <Button loading={startReview.pending} onClick={async () => { if (await startReview.run({ offeringId })) reloadAll(); }}>Start review</Button>
            )}
            {o.status === 'under_review' && (
              <>
                <Button variant="secondary" onClick={() => setDialog('return')}>Return to lecturer</Button>
                <Button onClick={() => setDialog('approve')}>Approve</Button>
              </>
            )}
          </>
        }
      />
      <ErrorAlert error={results.error} />

      <Card className="mb-6">
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd className="num text-sm break-words text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        {o.reviewComment && <Alert tone="info" title="Review comment" className="mt-4">{o.reviewComment}</Alert>}
      </Card>

      {results.data ? <VerificationPanel offering={o} results={results.data} /> : !results.error && <Skeleton className="mb-6 h-40 w-full" />}

      <Card padded={false} className="mb-6">
        <CardHeader divided title="Scores" description="Read only. Scores are changed by the lecturer." />
        <DataTable
          columns={resultColumns}
          rows={results.data}
          loading={results.loading}
          rowKey={(r) => r.id}
          empty={<EmptyState title="No students" body="No one is registered for this course." />}
        />
      </Card>

      <Card>
        <CardHeader title="Review history" />
        {history.error ? (
          <p className="mt-3 text-sm text-ink-muted">History is not available.</p>
        ) : history.data === undefined ? (
          <Skeleton className="mt-3 h-16 w-full" />
        ) : history.data.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No recent activity on this batch.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {history.data.map((log) => (
              <li key={log.id} className="py-2 text-sm">
                <div className="text-ink">{log.summary}</div>
                {log.reason && <div className="text-ink-soft">{log.reason}</div>}
                <div className="num text-xs text-ink-muted">{log.actorName}, {formatDateTime(log.at)}</div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={dialog === 'approve'}
        onClose={() => setDialog(null)}
        title="Approve these results?"
        body="The batch moves to the administrator for publishing. Scores can no longer be edited."
        confirmLabel="Approve"
        reason={{ label: 'Comment' }}
        onConfirm={async (comment) => {
          await approve.call({ offeringId, comment });
          reloadAll();
        }}
      />
      <ConfirmDialog
        open={dialog === 'return'}
        onClose={() => setDialog(null)}
        title="Return to the lecturer?"
        body="The lecturer can edit the scores again and must resubmit."
        confirmLabel="Return"
        tone="danger"
        reason={{ label: 'What must be corrected', required: true, minLength: 5 }}
        onConfirm={async (comment) => {
          await sendBack.call({ offeringId, comment });
          reloadAll();
        }}
      />
    </>
  );
}

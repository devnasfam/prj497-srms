import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { orderBy, where } from 'firebase/firestore';
import { REMARK_CODE } from '@shared/grading';
import { COLLECTIONS, MAX_CLASS_SIZE, type AuditLogDoc, type OfferingDoc, type ResultDoc } from '@shared/models';
import { getDocById, listDocs, useAction, useAsync } from '@/lib/data';
import { EMPTY, formatDateTime, formatNumber, formatScore } from '@/lib/format';
import { Button, ButtonLink, Card, ConfirmDialog, DataTable, EmptyState, PageHeader, Skeleton, StatusBadge, type Column } from '@/ui';
import { ErrorAlert } from './ErrorAlert';
import { VerificationPanel } from './ReviewChecks';

const resultColumns: Column<ResultDoc>[] = [
  { key: 'regNo', header: 'Reg No', cell: (r) => <span className="num whitespace-nowrap text-ink-soft">{r.regNo}</span> },
  { key: 'name', header: 'Student', cell: (r) => <span className="block max-w-56 truncate font-medium" title={r.studentName}>{r.studentName}</span> },
  { key: 'ca', header: 'CA', align: 'right', cell: (r) => formatScore(r.ca) },
  { key: 'exam', header: 'Exam', align: 'right', cell: (r) => formatScore(r.exam) },
  { key: 'total', header: 'Total', align: 'right', cell: (r) => <span className="font-semibold">{formatScore(r.total)}</span> },
  { key: 'grade', header: 'Grade', align: 'center', cell: (r) => <span className="font-medium">{r.grade ?? EMPTY}</span> },
  { key: 'remark', header: 'Remark', cell: (r) => REMARK_CODE[r.remark] || EMPTY },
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
    ['Lecturer', o.lecturerNames.join(', ') || EMPTY],
    ['Session', `${o.sessionName}, ${o.semesterName}`],
    ['Students', formatNumber(o.enrollmentCount)],
    ['Version', o.version ? String(o.version) : EMPTY],
    ['Submitted by', o.submittedByName ?? EMPTY],
    ['Submitted', formatDateTime(o.submittedAt)],
    ['Reviewed by', o.reviewedByName ?? EMPTY],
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

      <Card padded={false}>
        <div className="px-5 py-5">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
            {details.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs text-ink-muted">{label}</dt>
                <dd className="num text-sm font-medium break-words text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          {o.reviewComment && (
            <div className="mt-5 border-l-2 border-line-strong pl-4">
              <p className="text-xs text-ink-muted">Review comment</p>
              <p className="mt-0.5 max-w-3xl text-sm text-ink">{o.reviewComment}</p>
            </div>
          )}
        </div>

        {results.data ? (
          <VerificationPanel offering={o} results={results.data} />
        ) : (
          !results.error && <div className="border-t border-line px-5 py-5"><Skeleton className="h-32 w-full" /></div>
        )}

        <section aria-labelledby="scores-title" className="border-t border-line">
          <div className="px-5 pt-5 pb-4">
            <h2 id="scores-title" className="text-base font-semibold text-ink">Scores</h2>
            <p className="mt-0.5 text-sm text-ink-muted">Read only. Scores are changed by the lecturer.</p>
          </div>
          <div className="border-t border-line">
            <DataTable
              columns={resultColumns}
              rows={results.data}
              loading={results.loading}
              rowKey={(r) => r.id}
              empty={<EmptyState title="No students" body="No one is registered for this course." />}
            />
          </div>
        </section>

        <section aria-labelledby="history-title" className="border-t border-line px-5 py-5">
          <h2 id="history-title" className="text-base font-semibold text-ink">Review history</h2>
          {history.error ? (
            <p className="mt-2 text-sm text-ink-muted">History is not available.</p>
          ) : history.data === undefined ? (
            <Skeleton className="mt-3 h-16 w-full" />
          ) : history.data.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">No recent activity on this batch.</p>
          ) : (
            <ol className="mt-3 border-l border-line-strong">
              {history.data.map((log) => (
                <li key={log.id} className="pb-4 pl-4 text-sm last:pb-0">
                  <p className="text-ink">{log.summary}</p>
                  {log.reason && <p className="text-ink-soft">{log.reason}</p>}
                  <p className="num mt-0.5 text-xs text-ink-muted">{log.actorName}, {formatDateTime(log.at)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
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

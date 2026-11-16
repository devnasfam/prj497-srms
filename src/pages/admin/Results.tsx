import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ClipboardList } from 'lucide-react';
import type { OfferingDoc } from '@shared/models';
import { BATCH_STATUS_LABEL, type BatchStatus } from '@shared/workflow';
import { useAction } from '@/lib/data';
import { formatDateTime, formatNumber, formatPercent, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, Button, Card, ConfirmDialog, DataTable, EmptyState, KpiCard, Modal, PageHeader, StatusBadge, Tabs, useTabParam, type Column } from '@/ui';
import { StatsPanel } from './results/StatsPanel';
import { semesterLabel, useSemesterOfferings, useStatusOfferings } from './results/data';

const TAB_IDS = ['awaiting', 'progress', 'published'] as const;
const IN_PROGRESS: BatchStatus[] = ['draft', 'submitted', 'under_review', 'returned'];

const course: Column<OfferingDoc> = {
  key: 'course', header: 'Course',
  cell: (o) => (
    <div className="min-w-40">
      <p className="num font-medium text-ink">{o.courseCode}</p>
      <p className="text-sm text-ink-muted">{o.courseTitle}</p>
    </div>
  ),
};
const period: Column<OfferingDoc> = { key: 'period', header: 'Semester', cell: (o) => <span className="num">{semesterLabel(o)}</span>, hideBelow: 'md' };
const lecturers: Column<OfferingDoc> = { key: 'lecturers', header: 'Lecturers', cell: (o) => o.lecturerNames.join(', '), hideBelow: 'lg' };
const students: Column<OfferingDoc> = { key: 'students', header: 'Students', cell: (o) => formatNumber(o.enrollmentCount), align: 'right' };
const average: Column<OfferingDoc> = { key: 'average', header: 'Average', cell: (o) => formatScore(o.stats?.average), align: 'right', hideBelow: 'sm' };
const passRate: Column<OfferingDoc> = { key: 'pass', header: 'Pass rate', cell: (o) => formatPercent(o.stats?.passRate), align: 'right', hideBelow: 'sm' };

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="num text-sm text-ink">{value}</dd>
    </div>
  );
}

export default function Results() {
  const navigate = useNavigate();
  const { semester, loading: institutionLoading } = useInstitution();
  const [tab, setTab] = useTabParam(TAB_IDS);
  const approved = useStatusOfferings('approved', 'approvedAt');
  const published = useStatusOfferings('published', 'publishedAt');
  const current = useSemesterOfferings(semester?.id);
  const publish = useAction('results.publish', { successMessage: 'Results published.' });
  const [reviewing, setReviewing] = useState<OfferingDoc | null>(null);
  const [confirming, setConfirming] = useState(false);

  const inProgress = current.data?.filter((o) => IN_PROGRESS.includes(o.status));
  const error = approved.error ?? published.error ?? current.error;

  return (
    <>
      <PageHeader title="Result publication" description="Publish approved results and follow batches still being processed." />
      {error && <Alert tone="danger" className="mb-4">{error.message}</Alert>}
      <Tabs
        label="Result batches"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'awaiting', label: 'Awaiting publication', count: approved.data?.length },
          { id: 'progress', label: 'In progress', count: inProgress?.length },
          { id: 'published', label: 'Published', count: published.data?.length },
        ]}
      />

      {tab === 'awaiting' && (
        <Card padded={false} className="mt-4">
          <DataTable
            caption="Results awaiting publication"
            columns={[
              course, period, lecturers, students, average, passRate,
              { key: 'approved', header: 'Approved', cell: (o) => <span className="num">{formatDateTime(o.approvedAt)}</span>, hideBelow: 'md' },
              { key: 'review', header: '', align: 'right', cell: (o) => <Button size="sm" variant="secondary" onClick={() => setReviewing(o)}>Review</Button> },
            ]}
            rows={approved.data}
            loading={approved.loading}
            rowKey={(o) => o.id}
            empty={<EmptyState icon={CheckCircle2} title="Nothing to publish" body="Batches appear here once an examination officer approves them." />}
          />
        </Card>
      )}

      {tab === 'progress' && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {IN_PROGRESS.map((status) => (
              <KpiCard
                key={status}
                label={BATCH_STATUS_LABEL[status]}
                value={<span className="num">{formatNumber(current.data?.filter((o) => o.status === status).length)}</span>}
                loading={institutionLoading || current.loading}
              />
            ))}
          </div>
          <Card padded={false}>
            <DataTable
              caption="Batches in progress this semester"
              columns={[course, lecturers, students, { key: 'status', header: 'Status', cell: (o) => <StatusBadge status={o.status} /> }]}
              rows={semester ? inProgress : []}
              loading={institutionLoading || current.loading}
              rowKey={(o) => o.id}
              onRowClick={(o) => navigate(`/admin/offerings/${o.id}`)}
              empty={
                <EmptyState
                  icon={ClipboardList}
                  title={semester ? 'No batches in progress' : 'No current semester'}
                  body={semester ? `Every offering of ${semesterLabel(semester)} is approved or published.` : 'Set the current semester under Academic structure.'}
                />
              }
            />
          </Card>
        </div>
      )}

      {tab === 'published' && (
        <Card padded={false} className="mt-4">
          <DataTable
            caption="Published results"
            columns={[
              course, period, students, average, passRate,
              { key: 'published', header: 'Published', cell: (o) => <span className="num">{formatDateTime(o.publishedAt)}</span> },
              { key: 'by', header: 'By', cell: (o) => o.publishedByName ?? '', hideBelow: 'lg' },
            ]}
            rows={published.data}
            loading={published.loading}
            rowKey={(o) => o.id}
            onRowClick={(o) => navigate(`/admin/offerings/${o.id}`)}
            empty={<EmptyState icon={ClipboardList} title="No published results yet" />}
          />
        </Card>
      )}

      <Modal
        open={reviewing !== null}
        onClose={() => setReviewing(null)}
        title={reviewing ? `${reviewing.courseCode} ${reviewing.courseTitle}` : ''}
        description="Check the batch before publishing it to students."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewing(null)}>Close</Button>
            <Button onClick={() => setConfirming(true)}>Publish</Button>
          </>
        }
      >
        {reviewing && (
          <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              <Detail label="Session" value={reviewing.sessionName} />
              <Detail label="Semester" value={reviewing.semesterName} />
              <Detail label="Lecturer" value={reviewing.lecturerNames.join(', ')} />
              <Detail label="Reviewer" value={reviewing.reviewedByName ?? formatScore(null)} />
              <Detail label="Approved" value={formatDateTime(reviewing.approvedAt)} />
              <Detail label="Version" value={formatNumber(reviewing.version)} />
            </dl>
            {reviewing.reviewComment && <Alert tone="info" title="Reviewer comment">{reviewing.reviewComment}</Alert>}
            {reviewing.stats ? <StatsPanel stats={reviewing.stats} scheme={reviewing.gradingScheme} /> : <Alert tone="warning">This batch has no stored statistics.</Alert>}
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Publish these results?"
        body={reviewing ? `Students registered for ${reviewing.courseCode} will see their results at once. Later changes need a correction request.` : undefined}
        confirmLabel="Publish results"
        onConfirm={async () => {
          if (!reviewing) return;
          await publish.call({ offeringId: reviewing.id });
          setReviewing(null);
          approved.reload();
          published.reload();
        }}
      />
    </>
  );
}

import { useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { COLLECTIONS } from '@shared/models';
import { countDocs, useAsync } from '@/lib/data';
import { formatNumber } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { ButtonLink, Card, CardHeader, DataTable, EmptyState, KpiCard, PageHeader } from '@/ui';
import { ErrorAlert } from './ErrorAlert';
import { countByStatus, draftsOfSemester, offeringColumns, offeringsByStatus, oldestFirst, reviewPath } from './shared';

export default function Overview() {
  const navigate = useNavigate();
  const { semester } = useInstitution();

  const counts = useAsync('officer:overview:counts', async () => {
    const [byStatus, corrections] = await Promise.all([
      countByStatus(),
      countDocs(COLLECTIONS.corrections, [where('status', '==', 'pending')]),
    ]);
    return { byStatus, corrections };
  });
  const queue = useAsync('officer:overview:queue', () => offeringsByStatus('submitted').then(oldestFirst));
  const drafts = useAsync(semester ? `officer:overview:drafts:${semester.id}` : null, () => draftsOfSemester(semester!.id));

  const c = counts.data?.byStatus;
  const kpi = (value: number | undefined) => <span className="num">{formatNumber(value)}</span>;

  return (
    <>
      <PageHeader
        title="Overview"
        description={semester ? `${semester.sessionName}, ${semester.name}` : 'Result batches waiting for review.'}
        actions={<ButtonLink to="/officer/reviews">Open reviews</ButtonLink>}
      />
      <ErrorAlert error={counts.error ?? queue.error ?? drafts.error} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Pending review" value={kpi(c?.submitted)} tone="warning" loading={counts.loading} />
        <KpiCard label="Under review" value={kpi(c?.under_review)} tone="info" loading={counts.loading} />
        <KpiCard label="Returned" value={kpi(c?.returned)} tone="danger" loading={counts.loading} />
        <KpiCard label="Approved" value={kpi(c?.approved)} tone="success" loading={counts.loading} />
        <KpiCard label="Published" value={kpi(c?.published)} loading={counts.loading} />
        <KpiCard label="Pending corrections" value={kpi(counts.data?.corrections)} tone="warning" loading={counts.loading} />
      </div>

      <Card padded={false} className="mb-6">
        <CardHeader
          divided
          title="Waiting for review"
          description="Oldest submission first."
          action={<ButtonLink to="/officer/reviews" variant="secondary" size="sm">All reviews</ButtonLink>}
        />
        <DataTable
          columns={offeringColumns}
          rows={queue.data}
          loading={queue.loading}
          rowKey={(o) => o.id}
          onRowClick={(o) => navigate(reviewPath(o))}
          empty={<EmptyState title="Nothing to review" body="New submissions from lecturers appear here." />}
        />
      </Card>

      <Card padded={false}>
        <CardHeader divided title="Outstanding this semester" description="Courses whose results have not been submitted yet." />
        {semester ? (
          <DataTable
            columns={offeringColumns.filter((col) => col.key !== 'submitted' && col.key !== 'complete' && col.key !== 'missing')}
            rows={drafts.data}
            loading={drafts.loading}
            rowKey={(o) => o.id}
            empty={<EmptyState title="No outstanding results" body="Every course in the current semester has been submitted." />}
          />
        ) : (
          <EmptyState title="No current semester" body="An administrator has not set the current semester." />
        )}
      </Card>
    </>
  );
}

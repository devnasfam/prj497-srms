import { useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { COLLECTIONS } from '@shared/models';
import { countDocs, useAsync } from '@/lib/data';
import { formatNumber } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { ButtonLink, Card, CardHeader, DataTable, EmptyState, PageHeader } from '@/ui';
import { StatBand } from '../lecturer/StatBand';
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

  return (
    <>
      <PageHeader
        title="Overview"
        description={semester ? `${semester.sessionName}, ${semester.name}` : 'Result batches waiting for review.'}
        actions={<ButtonLink to="/officer/reviews">Open reviews</ButtonLink>}
      />
      <ErrorAlert error={counts.error ?? queue.error ?? drafts.error} />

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

      <StatBand
        className="mb-6"
        loading={counts.loading}
        stats={[
          { label: 'Pending review', value: formatNumber(c?.submitted), tone: c?.submitted ? 'warning' : undefined },
          { label: 'Under review', value: formatNumber(c?.under_review) },
          { label: 'Returned', value: formatNumber(c?.returned), tone: c?.returned ? 'danger' : undefined },
          { label: 'Approved', value: formatNumber(c?.approved) },
          { label: 'Published', value: formatNumber(c?.published) },
          { label: 'Pending corrections', value: formatNumber(counts.data?.corrections), tone: counts.data?.corrections ? 'warning' : undefined },
        ]}
      />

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

import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, ButtonLink, Card, CardHeader, EmptyState, PageHeader, Skeleton, StatusBadge } from '@/ui';
import { formatNumber } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { StatBand } from './StatBand';
import { courseLabel, useMyOfferings } from './data';

export default function Overview() {
  const { semester, loading: periodLoading } = useInstitution();
  const offerings = useMyOfferings();
  const loading = periodLoading || (offerings.loading && !offerings.data);
  const mine = (offerings.data ?? []).filter((o) => o.semesterId === semester?.id);
  const returned = mine.filter((o) => o.status === 'returned');
  const drafts = mine.filter((o) => o.status === 'draft');
  const attention = [...returned, ...drafts];
  const students = mine.reduce((sum, o) => sum + o.enrollmentCount, 0);

  return (
    <>
      <PageHeader
        title="Overview"
        description={semester ? `${semester.sessionName}, ${semester.name}` : 'Your courses this semester'}
        actions={<ButtonLink to="/lecturer/courses" variant="secondary">All courses</ButtonLink>}
      />
      {offerings.error && <Alert tone="danger" title="Could not load your courses" className="mb-6">{offerings.error.message}</Alert>}
      {!periodLoading && !semester && <Alert tone="warning" title="No current semester" className="mb-6">An administrator has not set the current semester yet.</Alert>}

      <Card padded={false} className="mb-6">
        <CardHeader title="Needs attention" description="Returned results first, then drafts." divided />
        {loading ? (
          <div className="space-y-3 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : attention.length === 0 ? (
          <EmptyState title="Nothing needs attention" body="You have no drafts or returned results this semester." />
        ) : (
          <ul className="divide-y divide-line">
            {attention.map((o) => (
              <li key={o.id}>
                <Link to={`/lecturer/courses/${o.id}`} className="flex min-h-14 items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-paper active:bg-paper-deep">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink">{courseLabel(o)}</span>
                    <span className="block truncate text-sm text-ink-muted">
                      {o.status === 'returned' ? o.reviewComment || 'Returned by the examination officer.' : 'Scores not submitted yet.'}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={o.status} />
                    <ChevronRight aria-hidden className="size-4 text-ink-muted" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <StatBand
        className="mb-6"
        loading={loading}
        stats={[
          { label: 'Courses', value: formatNumber(mine.length) },
          { label: 'Students', value: formatNumber(students) },
          { label: 'Drafts to finish', value: formatNumber(drafts.length), tone: drafts.length ? 'warning' : undefined },
          { label: 'Returned', value: formatNumber(returned.length), tone: returned.length ? 'danger' : undefined },
        ]}
      />

      <div className="flex flex-wrap gap-2">
        <ButtonLink to="/lecturer/submissions" variant="ghost">Submissions</ButtonLink>
        <ButtonLink to="/lecturer/corrections" variant="ghost">Corrections</ButtonLink>
        <ButtonLink to="/lecturer/analytics" variant="ghost">Analytics</ButtonLink>
      </div>
    </>
  );
}

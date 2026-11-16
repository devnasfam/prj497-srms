import { BookOpen, FilePen, Undo2, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, ButtonLink, Card, CardHeader, EmptyState, KpiCard, PageHeader, Skeleton, StatusBadge } from '@/ui';
import { formatNumber } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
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
      {offerings.error && <Alert tone="danger" title="Could not load your courses">{offerings.error.message}</Alert>}
      {!periodLoading && !semester && <Alert tone="warning" title="No current semester">An administrator has not set the current semester yet.</Alert>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Courses" value={formatNumber(mine.length)} icon={BookOpen} loading={loading} />
        <KpiCard label="Students" value={formatNumber(students)} icon={Users} loading={loading} />
        <KpiCard label="Drafts to finish" value={formatNumber(drafts.length)} icon={FilePen} tone={drafts.length ? 'warning' : 'neutral'} loading={loading} />
        <KpiCard label="Returned" value={formatNumber(returned.length)} hint="Need correction" icon={Undo2} tone={returned.length ? 'danger' : 'neutral'} loading={loading} />
      </div>

      <Card padded={false}>
        <CardHeader title="Needs attention" description="Returned results first, then drafts." divided />
        {loading ? (
          <div className="space-y-3 p-4"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : attention.length === 0 ? (
          <EmptyState title="Nothing needs attention" body="You have no drafts or returned results this semester." />
        ) : (
          <ul className="divide-y divide-line">
            {attention.map((o) => (
              <li key={o.id}>
                <Link to={`/lecturer/courses/${o.id}`} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 transition-colors hover:bg-paper">
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{courseLabel(o)}</span>
                    <span className="block text-sm text-ink-muted">
                      {o.status === 'returned' ? o.reviewComment || 'Returned by the examination officer.' : 'Scores not submitted yet.'}
                    </span>
                  </span>
                  <StatusBadge status={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        <ButtonLink to="/lecturer/submissions" variant="ghost">Submissions</ButtonLink>
        <ButtonLink to="/lecturer/corrections" variant="ghost">Corrections</ButtonLink>
        <ButtonLink to="/lecturer/analytics" variant="ghost">Analytics</ButtonLink>
      </div>
    </>
  );
}

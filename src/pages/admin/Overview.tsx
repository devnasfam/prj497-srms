import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { orderBy, where } from 'firebase/firestore';
import { mergeStats } from '@shared/analytics';
import { COLLECTIONS, type OfferingDoc } from '@shared/models';
import { BATCH_STATUSES } from '@shared/workflow';
import { countDocs, listDocs, useAsync } from '@/lib/data';
import { formatNumber, formatPercent, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, ButtonLink, Card, CardHeader, PageHeader, Skeleton, StatusBadge } from '@/ui';
import { Bars, ChartCard } from '@/ui/charts';
import { STATUS_COLOR, gradeRows } from './results/data';
import { StatBand } from './results/StatBand';

function Attention({ to, count, title, body, loading }: { to: string; count: number | null | undefined; title: string; body: string; loading: boolean }) {
  const quiet = !loading && !count;
  return (
    <li>
      <Link
        to={to}
        className="group flex min-h-16 items-center gap-4 px-5 py-3 transition-colors hover:bg-paper focus-visible:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-paper-deep"
      >
        <span className="w-9 shrink-0">
          {loading ? <Skeleton className="h-7 w-8" /> : <span className={`num text-2xl font-semibold tracking-tight ${quiet ? 'text-ink-muted' : 'text-ink'}`}>{formatNumber(count)}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-ink">{title}</span>
          <span className="block text-sm text-ink-muted">{body}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </Link>
    </li>
  );
}

export default function Overview() {
  const { semester, settings, loading: institutionLoading } = useInstitution();
  const semesterId = semester?.id ?? null;

  const counts = useAsync(`overview:counts:${semesterId ?? 'none'}`, async () => {
    const [students, lecturers, courses, awaiting, approved, published] = await Promise.all([
      countDocs(COLLECTIONS.students),
      countDocs(COLLECTIONS.users, [where('role', '==', 'lecturer')]),
      countDocs(COLLECTIONS.courses),
      countDocs(COLLECTIONS.offerings, [where('status', 'in', ['submitted', 'under_review'])]),
      countDocs(COLLECTIONS.offerings, [where('status', '==', 'approved')]),
      semesterId ? countDocs(COLLECTIONS.offerings, [where('semesterId', '==', semesterId), where('status', '==', 'published')]) : null,
    ]);
    return { students, lecturers, courses, awaiting, approved, published };
  });

  const offerings = useAsync(semesterId ? `overview:offerings:${semesterId}` : null, async () =>
    (await listDocs<OfferingDoc>(COLLECTIONS.offerings, [where('semesterId', '==', semesterId), orderBy('courseCode')], { pageSize: 200 })).items,
  );

  const list = offerings.data ?? [];
  const stats = mergeStats(list.map((offering) => offering.stats));
  const grades = gradeRows(stats, settings?.gradingScheme).map((row) => ({ grade: row.grade, students: row.count }));
  const byStatus = BATCH_STATUSES.map((status) => ({ status, value: list.filter((offering) => offering.status === status).length }));
  const c = counts.data;
  const chartsLoading = institutionLoading || offerings.loading;
  const error = counts.error ?? offerings.error;

  return (
    <>
      <PageHeader title="Overview" description={semester ? `${semester.sessionName}, ${semester.name}` : 'No current semester is set.'} />
      {error && <Alert tone="danger" className="mb-5">{error.message}</Alert>}
      {!institutionLoading && !semester && (
        <Alert tone="warning" className="mb-5" action={<ButtonLink to="/admin/academic?tab=sessions" size="sm" variant="secondary">Set it</ButtonLink>}>
          Choose the current semester to see this semester's figures.
        </Alert>
      )}

      <StatBand
        loading={counts.loading || chartsLoading}
        items={[
          { label: 'Students', value: formatNumber(c?.students) },
          { label: 'Lecturers', value: formatNumber(c?.lecturers) },
          { label: 'Courses', value: formatNumber(c?.courses) },
          { label: 'Offerings', value: formatNumber(semester ? list.length : null), hint: 'This semester' },
          { label: 'Average score', value: formatScore(stats.average), hint: `${formatNumber(semester ? stats.scored : null)} scored results` },
          { label: 'Pass rate', value: formatPercent(stats.passRate) },
        ]}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card padded={false} className="overflow-hidden lg:col-span-3">
          <CardHeader divided title="Needs attention" description="Result batches waiting on a decision." />
          <ul className="divide-y divide-line">
            <Attention to="/admin/results?tab=progress" count={c?.awaiting} loading={counts.loading} title="Awaiting review" body="Submitted by lecturers, with the examination officer." />
            <Attention to="/admin/results" count={c?.approved} loading={counts.loading} title="Approved, awaiting publication" body="Checked and approved. Publish to release them to students." />
            <Attention to="/admin/results?tab=published" count={c?.published} loading={counts.loading} title="Published this semester" body="Visible to registered students." />
          </ul>
        </Card>

        <Card padded={false} className="overflow-hidden lg:col-span-2">
          <CardHeader divided title="Batches by status" description="Current semester" />
          {chartsLoading ? (
            <div className="grid gap-3 p-5">{[0, 1, 2, 3].map((n) => <Skeleton key={n} className="h-5 w-full" />)}</div>
          ) : list.length === 0 ? (
            <p className="px-5 py-8 text-sm text-ink-muted">No course offerings in the current semester.</p>
          ) : (
            <div className="px-5 py-4">
              <div role="img" aria-label="Share of result batches in each status" className="flex h-2 gap-px overflow-hidden rounded-full bg-paper-deep">
                {byStatus.filter((slice) => slice.value > 0).map((slice) => (
                  <span key={slice.status} style={{ width: `${(slice.value / list.length) * 100}%`, background: STATUS_COLOR[slice.status] }} />
                ))}
              </div>
              <ul className="mt-3 divide-y divide-line">
                {byStatus.map((slice) => (
                  <li key={slice.status} className="flex items-center justify-between gap-3 py-2">
                    <StatusBadge status={slice.status} />
                    <span className={`num text-sm ${slice.value ? 'font-medium text-ink' : 'text-ink-muted'}`}>{formatNumber(slice.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <ChartCard title="Grade distribution" description="Current semester, all submitted batches" loading={chartsLoading} empty={stats.scored === 0} emptyBody="Grades appear once a batch is submitted.">
          <Bars data={grades} xKey="grade" series={[{ key: 'students', label: 'Students' }]} label="Students per grade this semester" height={220} />
        </ChartCard>
      </div>
    </>
  );
}

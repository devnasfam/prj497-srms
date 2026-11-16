import { BookOpen, ClipboardCheck, GraduationCap, Hourglass, Send, Users } from 'lucide-react';
import { orderBy, where } from 'firebase/firestore';
import { mergeStats } from '@shared/analytics';
import { COLLECTIONS, type OfferingDoc } from '@shared/models';
import { BATCH_STATUSES, BATCH_STATUS_LABEL } from '@shared/workflow';
import { countDocs, listDocs, useAsync } from '@/lib/data';
import { formatNumber, formatPercent, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, ButtonLink, Card, CardHeader, KpiCard, PageHeader } from '@/ui';
import { Bars, ChartCard, Donut } from '@/ui/charts';

const LINKS = [
  { to: '/admin/students', label: 'Students' },
  { to: '/admin/staff', label: 'Staff' },
  { to: '/admin/academic', label: 'Academic setup' },
  { to: '/admin/offerings', label: 'Course offerings' },
  { to: '/admin/results', label: 'Results' },
  { to: '/admin/audit', label: 'Audit log' },
];

export default function Overview() {
  const { semester, loading: institutionLoading } = useInstitution();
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
  const grades = Object.entries(stats.gradeDistribution)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([grade, students]) => ({ grade, students }));
  const byStatus = BATCH_STATUSES.map((status) => ({
    name: BATCH_STATUS_LABEL[status],
    value: list.filter((offering) => offering.status === status).length,
  })).filter((slice) => slice.value > 0);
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
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <KpiCard label="Students" value={formatNumber(c?.students)} icon={GraduationCap} loading={counts.loading} />
        <KpiCard label="Lecturers" value={formatNumber(c?.lecturers)} icon={Users} loading={counts.loading} />
        <KpiCard label="Courses" value={formatNumber(c?.courses)} icon={BookOpen} loading={counts.loading} />
        <KpiCard label="Awaiting review" value={formatNumber(c?.awaiting)} icon={Hourglass} tone="warning" hint="Submitted or under review" loading={counts.loading} />
        <KpiCard label="Approved, not published" value={formatNumber(c?.approved)} icon={ClipboardCheck} tone="info" loading={counts.loading} />
        <KpiCard label="Published this semester" value={formatNumber(c?.published)} icon={Send} tone="success" loading={counts.loading} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Offerings this semester" value={formatNumber(semester ? list.length : null)} loading={chartsLoading} />
        <KpiCard label="Scored results" value={formatNumber(semester ? stats.scored : null)} loading={chartsLoading} />
        <KpiCard label="Average score" value={formatScore(stats.average)} loading={chartsLoading} />
        <KpiCard label="Pass rate" value={formatPercent(stats.passRate)} loading={chartsLoading} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <ChartCard title="Grade distribution" description="Current semester, all submitted batches" loading={chartsLoading} empty={grades.length === 0} emptyBody="Grades appear once a batch is submitted.">
          <Bars data={grades} xKey="grade" series={[{ key: 'students', label: 'Students' }]} label="Students per grade this semester" />
        </ChartCard>
        <ChartCard title="Batches by status" description="Current semester" loading={chartsLoading} empty={byStatus.length === 0} emptyBody="No course offerings in the current semester.">
          <Donut data={byStatus} label="Result batches by status" />
        </ChartCard>
      </div>

      <Card className="mt-5">
        <CardHeader title="Quick links" />
        <div className="flex flex-wrap gap-2">
          {LINKS.map((link) => <ButtonLink key={link.to} to={link.to} variant="secondary" size="sm">{link.label}</ButtonLink>)}
        </div>
      </Card>
    </>
  );
}

import { useMemo, useState } from 'react';
import { mergeStats } from '@shared/analytics';
import type { OfferingDoc } from '@shared/models';
import { formatNumber, formatPercent, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, Card, CardHeader, DataTable, EmptyState, KpiCard, PageHeader, Select } from '@/ui';
import { Bars, ChartCard, Donut, Lines } from '@/ui/charts';
import { gradeRows, semesterLabel, semesterOptions, useDepartments, useSemesterOfferings, useSemesters, useStatusOfferings } from './results/data';

/** Published batches merged per key, using only the statistics stored on each offering. */
function groupStats(offerings: OfferingDoc[], keyOf: (o: OfferingDoc) => string) {
  const groups = new Map<string, OfferingDoc[]>();
  for (const o of offerings) groups.set(keyOf(o), [...(groups.get(keyOf(o)) ?? []), o]);
  return [...groups.entries()].map(([key, list]) => ({ key, first: list[0], courses: list.length, stats: mergeStats(list.map((o) => o.stats)) }));
}

export default function Analytics() {
  const institution = useInstitution();
  const semesters = useSemesters();
  const departments = useDepartments();
  const [chosen, setChosen] = useState<string | null>(null);
  const semesterId = chosen ?? institution.semester?.id ?? semesters.data?.[0]?.id ?? null;
  const offerings = useSemesterOfferings(semesterId);
  const history = useStatusOfferings('published', 'publishedAt');
  const loading = institution.loading || semesters.loading || offerings.loading;

  const published = useMemo(() => (offerings.data ?? []).filter((o) => o.status === 'published'), [offerings.data]);
  const stats = useMemo(() => mergeStats(published.map((o) => o.stats)), [published]);
  const grades = gradeRows(stats, institution.settings?.gradingScheme);
  const byDepartment = useMemo(() => {
    const names = new Map((departments.data ?? []).map((d) => [d.id, d.name]));
    return groupStats(published, (o) => o.departmentId)
      .map((g) => ({ ...g, name: names.get(g.key) ?? g.key }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [published, departments.data]);
  const trend = useMemo(
    () =>
      groupStats(history.data ?? [], (o) => o.semesterId)
        .sort((a, b) => a.first.semesterOrder - b.first.semesterOrder)
        .map((g) => ({ semester: semesterLabel(g.first), average: g.stats.average, passRate: g.stats.passRate })),
    [history.data],
  );
  const error = semesters.error ?? offerings.error ?? history.error ?? departments.error;
  const empty = stats.scored === 0;

  return (
    <>
      <PageHeader title="Analytics" description="Institution-wide performance, from published results only." />
      <div className="mb-4 max-w-xs">
        <Select aria-label="Semester" value={semesterId ?? ''} onChange={(e) => setChosen(e.target.value)} options={semesterOptions(semesters.data)} />
      </div>
      {error && <Alert tone="danger" className="mb-4">{error.message}</Alert>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Average score" value={<span className="num">{formatScore(stats.average)}</span>} loading={loading} />
        <KpiCard label="Pass rate" value={<span className="num">{formatPercent(stats.passRate)}</span>} loading={loading} />
        <KpiCard label="Scored results" value={<span className="num">{formatNumber(stats.scored)}</span>} hint="Course results with a score" loading={loading} />
        <KpiCard label="Published courses" value={<span className="num">{formatNumber(published.length)}</span>} hint={`of ${formatNumber(offerings.data?.length)} offered`} loading={loading} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <ChartCard title="Grade distribution" loading={loading} empty={empty} emptyBody="No results are published for this semester yet.">
          <Bars data={grades} xKey="grade" series={[{ key: 'count', label: 'Results' }]} label="Grade distribution for the semester" />
        </ChartCard>
        <ChartCard title="Pass and fail" loading={loading} empty={empty} emptyBody="No results are published for this semester yet.">
          <Donut
            label="Passed and failed results for the semester"
            data={[
              { name: 'Passed', value: stats.passed, color: 'var(--color-success)' },
              { name: 'Failed', value: stats.failed, color: 'var(--color-danger)' },
            ]}
          />
        </ChartCard>
      </div>

      <Card padded={false} className="mb-6">
        <CardHeader divided title="Performance by department" description="Published courses of the chosen semester." />
        <DataTable
          caption="Performance by department"
          columns={[
            { key: 'name', header: 'Department', cell: (d) => d.name },
            { key: 'courses', header: 'Courses', cell: (d) => formatNumber(d.courses), align: 'right' },
            { key: 'scored', header: 'Scored', cell: (d) => formatNumber(d.stats.scored), align: 'right', hideBelow: 'sm' },
            { key: 'average', header: 'Average', cell: (d) => formatScore(d.stats.average), align: 'right' },
            { key: 'pass', header: 'Pass rate', cell: (d) => formatPercent(d.stats.passRate), align: 'right' },
          ]}
          rows={byDepartment}
          loading={loading}
          rowKey={(d) => d.key}
          empty={<EmptyState title="No published results" body="Department figures appear once results are published." />}
        />
      </Card>

      <ChartCard title="Across semesters" description="Average score and pass rate of published results." loading={history.loading} empty={trend.length === 0}>
        <Lines
          data={trend}
          xKey="semester"
          series={[{ key: 'average', label: 'Average score' }, { key: 'passRate', label: 'Pass rate (%)' }]}
          label="Average score and pass rate per semester"
          domain={[0, 100]}
        />
      </ChartCard>
    </>
  );
}

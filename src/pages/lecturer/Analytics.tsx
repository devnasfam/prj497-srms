import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { ResultDoc } from '@shared/models';
import { Alert, Card, CardHeader, DataTable, EmptyState, KpiCard, PageHeader, Select, type Column } from '@/ui';
import { Bars, ChartCard } from '@/ui/charts';
import { EMPTY, formatNumber, formatPercent, formatScore } from '@/lib/format';
import { courseLabel, periodLabel, remarkText, useMyOfferings, useOfferingResults } from './data';

const columns: Column<ResultDoc>[] = [
  { key: 'student', header: 'Student', cell: (r) => r.studentName },
  { key: 'regNo', header: 'Reg No', cell: (r) => <span className="num">{r.regNo}</span> },
  { key: 'total', header: 'Total', align: 'right', cell: (r) => formatScore(r.total) },
  { key: 'grade', header: 'Grade', align: 'center', cell: (r) => r.grade ?? EMPTY },
  { key: 'remark', header: 'Remark', cell: (r) => remarkText(r.remark) },
];

export default function Analytics() {
  const offerings = useMyOfferings();
  const withStats = (offerings.data ?? []).filter((o) => o.stats);
  const [chosen, setChosen] = useState('');
  const offering = withStats.find((o) => o.id === chosen) ?? withStats[0];
  const results = useOfferingResults(offering?.id ?? null);
  const stats = offering?.stats;
  const loading = offerings.loading && !offerings.data;
  const attention = results.data?.filter((r) => r.passed === false || r.remark !== 'none');
  const grades = offering && stats ? offering.gradingScheme.bands.map((b) => ({ grade: b.grade, students: stats.gradeDistribution[b.grade] ?? 0 })) : [];

  return (
    <>
      <PageHeader title="Analytics" description="Class performance for one course at a time." />
      {offerings.error && <Alert tone="danger" title="Could not load your courses">{offerings.error.message}</Alert>}
      {!loading && !offerings.error && withStats.length === 0 ? (
        <Card><EmptyState icon={BarChart3} title="No statistics yet" body="Figures appear after you submit the results of a course." /></Card>
      ) : (
        <>
          <div className="max-w-md">
            <Select
              aria-label="Course"
              value={offering?.id ?? ''}
              onChange={(e) => setChosen(e.target.value)}
              options={withStats.map((o) => ({ value: o.id, label: `${courseLabel(o)} (${periodLabel(o)})` }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <KpiCard label="Enrolled" value={formatNumber(stats?.count)} loading={loading} />
            <KpiCard label="Completed" value={formatNumber(stats && stats.scored + stats.remarked)} loading={loading} />
            <KpiCard label="Class average" value={formatScore(stats?.average)} loading={loading} />
            <KpiCard label="Highest" value={formatScore(stats?.highest)} loading={loading} />
            <KpiCard label="Lowest" value={formatScore(stats?.lowest)} loading={loading} />
            <KpiCard label="Pass rate" value={formatPercent(stats?.passRate)} loading={loading} />
          </div>
          <ChartCard title="Grade distribution" loading={loading} empty={!stats || stats.scored === 0} emptyTitle="No scored students">
            <Bars data={grades} xKey="grade" series={[{ key: 'students', label: 'Students' }]} label={`Grade distribution for ${offering?.courseCode ?? 'course'}`} />
          </ChartCard>
          <Card padded={false}>
            <CardHeader title="Students needing attention" description="Did not pass, or carry a remark." divided />
            {results.error && <Alert tone="danger" className="m-4">{results.error.message}</Alert>}
            <DataTable
              caption="Students needing attention"
              columns={columns}
              rows={results.error ? [] : attention}
              loading={loading || results.loading}
              rowKey={(r) => r.id}
              empty={<EmptyState title="No students need attention" body="Everyone in this course passed." />}
            />
          </Card>
        </>
      )}
    </>
  );
}

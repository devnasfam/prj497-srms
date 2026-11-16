import { BATCH_STATUSES, BATCH_STATUS_LABEL } from '@shared/workflow';
import { useAsync } from '@/lib/data';
import { formatNumber } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Card, CardHeader, DataTable, EmptyState, KpiCard, PageHeader } from '@/ui';
import { Bars, ChartCard, Donut } from '@/ui/charts';
import { ErrorAlert } from './ErrorAlert';
import { countByStatus, departmentNames, formatDuration, offeringColumns, offeringsByStatus, offeringsOfSemester } from './shared';

export default function Analytics() {
  const { semester } = useInstitution();

  const counts = useAsync('officer:analytics:counts', countByStatus);
  const reviewed = useAsync('officer:analytics:reviewed', async () => {
    const lists = await Promise.all([offeringsByStatus('returned'), offeringsByStatus('approved', 'approvedAt'), offeringsByStatus('published', 'publishedAt')]);
    const durations = lists.flat().flatMap((o) => (o.reviewedAt !== null && o.submittedAt !== null && o.reviewedAt >= o.submittedAt ? [o.reviewedAt - o.submittedAt] : []));
    return { reviews: durations.length, average: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null };
  });
  const current = useAsync(semester ? `officer:analytics:semester:${semester.id}` : null, async () => {
    const [offerings, names] = await Promise.all([offeringsOfSemester(semester!.id), departmentNames()]);
    return { offerings, names };
  });

  const byStatus = counts.data;
  const total = byStatus ? BATCH_STATUSES.reduce((sum, status) => sum + byStatus[status], 0) : undefined;
  const donut = byStatus ? BATCH_STATUSES.map((status) => ({ name: BATCH_STATUS_LABEL[status], value: byStatus[status] })).filter((d) => d.value > 0) : [];

  const offerings = current.data?.offerings;
  const incomplete = offerings?.filter((o) => o.status === 'draft' || (o.stats?.missing ?? 0) > 0);
  const outstanding = new Map<string, number>();
  for (const o of offerings ?? []) {
    if (o.status !== 'published') outstanding.set(o.departmentId, (outstanding.get(o.departmentId) ?? 0) + 1);
  }
  const byDepartment = [...outstanding.entries()]
    .map(([id, count]) => ({ department: current.data?.names[id] ?? id, count }))
    .sort((a, b) => b.count - a.count);

  return (
    <>
      <PageHeader title="Analytics" description={semester ? `Review activity. Semester figures are for ${semester.sessionName}, ${semester.name}.` : 'Review activity.'} />
      <ErrorAlert error={counts.error ?? reviewed.error ?? current.error} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Result batches" value={<span className="num">{formatNumber(total)}</span>} loading={counts.loading} />
        <KpiCard label="Average review time" value={<span className="num">{formatDuration(reviewed.data?.average ?? null)}</span>} hint="From submission to decision" loading={reviewed.loading} />
        <KpiCard label="Reviews measured" value={<span className="num">{formatNumber(reviewed.data?.reviews)}</span>} loading={reviewed.loading} />
        <KpiCard label="Incomplete this semester" value={<span className="num">{formatNumber(incomplete?.length)}</span>} tone="warning" loading={current.loading} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <ChartCard title="Batches by status" loading={counts.loading} empty={donut.length === 0} emptyBody="No course offerings exist yet.">
          <Donut data={donut} label="Result batches by status" />
        </ChartCard>
        <ChartCard
          title="Outstanding by department"
          description="Offerings of the current semester that are not published."
          loading={current.loading}
          empty={byDepartment.length === 0}
          emptyTitle={semester ? 'Nothing outstanding' : 'No current semester'}
          emptyBody={semester ? 'Every offering this semester is published.' : 'An administrator has not set the current semester.'}
        >
          <Bars data={byDepartment} xKey="department" series={[{ key: 'count', label: 'Outstanding offerings' }]} label="Outstanding offerings by department" />
        </ChartCard>
      </div>

      <Card padded={false}>
        <CardHeader divided title="Offerings with missing marks" description="Drafts, and batches with students who have no score or remark." />
        {semester ? (
          <DataTable
            columns={offeringColumns}
            rows={incomplete}
            loading={current.loading}
            rowKey={(o) => o.id}
            empty={<EmptyState title="No missing marks" body="Every offering this semester is fully scored." />}
          />
        ) : (
          <EmptyState title="No current semester" body="An administrator has not set the current semester." />
        )}
      </Card>
    </>
  );
}

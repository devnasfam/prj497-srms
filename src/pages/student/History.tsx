import { History as HistoryIcon } from 'lucide-react';
import { formatGpa, formatNumber, formatPercent } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Card, CardHeader, EmptyState, PageHeader, Skeleton } from '@/ui';
import { LoadError, ResultsTable } from './parts';
import { useStudentData } from './useStudentData';

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="num text-base font-semibold text-ink">{value}</dd>
    </div>
  );
}

export default function History() {
  const { settings } = useInstitution();
  const { data, loading, error, reload } = useStudentData();
  const gpaOn = settings?.gradingScheme.gpaEnabled !== false;
  const semesters = [...(data?.semesters ?? [])].reverse();

  return (
    <>
      <PageHeader title="Academic history" description="Every semester in order, with published results only." />
      {error && <LoadError error={error} retry={reload} />}
      {loading && !data && <Skeleton className="h-48 w-full" />}
      {data && semesters.length === 0 && (
        <Card><EmptyState icon={HistoryIcon} title="No history yet" body="Your semesters will appear here once you are registered." /></Card>
      )}
      {semesters.map((s) => {
        const summary = data!.summaries.find((x) => x.semesterId === s.id);
        return (
          <Card key={s.id} padded={false}>
            <CardHeader title={s.label} divided />
            {summary ? (
              <dl className="grid grid-cols-2 gap-4 border-b border-line p-4 sm:grid-cols-4">
                {gpaOn ? <Figure label="GPA" value={formatGpa(summary.gpa)} /> : <Figure label="Average score" value={formatPercent(summary.averageScore)} />}
                {gpaOn && <Figure label="CGPA at this point" value={formatGpa(summary.cgpa)} />}
                <Figure label="Cumulative units" value={formatNumber(summary.cumulativeUnits)} />
                <Figure label="Cumulative units passed" value={formatNumber(summary.cumulativeUnitsPassed)} />
              </dl>
            ) : (
              <p className="border-b border-line p-4 text-sm text-ink-muted">Not yet published.</p>
            )}
            <ResultsTable rows={data!.results.filter((r) => r.semesterId === s.id)} caption={`Published results for ${s.label}`} />
          </Card>
        );
      })}
    </>
  );
}

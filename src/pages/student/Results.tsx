import { useState } from 'react';
import { FileText } from 'lucide-react';
import { formatGpa, formatNumber, formatPercent } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { ButtonLink, Card, EmptyState, Field, KpiCard, PageHeader, Select } from '@/ui';
import { LoadError, ResultsTable } from './parts';
import { useStudentData } from './useStudentData';

export default function Results() {
  const { settings } = useInstitution();
  const { data, loading, error, reload } = useStudentData();
  const [picked, setPicked] = useState('');
  const semesterId = picked || data?.semesters[0]?.id || '';
  const busy = loading && !data;

  const rows = data?.results.filter((r) => r.semesterId === semesterId);
  const summary = data?.summaries.find((s) => s.semesterId === semesterId) ?? null;
  const pending = data ? data.registrations.filter((r) => r.semesterId === semesterId && r.status === 'registered').length - (rows?.length ?? 0) : 0;
  const gpaOn = settings?.gradingScheme.gpaEnabled !== false;

  return (
    <>
      <PageHeader
        title="My results"
        description="Published results by semester."
        actions={semesterId && rows && rows.length > 0 ? <ButtonLink to={`/student/results/${semesterId}`} variant="secondary" leftIcon={<FileText className="size-4" />}>View result sheet</ButtonLink> : undefined}
      />
      {error && <LoadError error={error} retry={reload} />}
      {data && data.semesters.length === 0 ? (
        <Card><EmptyState icon={FileText} title="No results yet" body="Results appear here once they are published." /></Card>
      ) : (
        <>
          <Field label="Semester" className="max-w-xs">
            <Select value={semesterId} onChange={(e) => setPicked(e.target.value)} options={(data?.semesters ?? []).map((s) => ({ value: s.id, label: s.label }))} disabled={busy} />
          </Field>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {gpaOn ? (
              <>
                <KpiCard label="Semester GPA" value={<span className="num">{formatGpa(summary?.gpa)}</span>} tone="info" loading={busy} />
                <KpiCard label="CGPA" value={<span className="num">{formatGpa(summary?.cgpa)}</span>} loading={busy} />
              </>
            ) : (
              <KpiCard label="Average score" value={<span className="num">{formatPercent(summary?.averageScore)}</span>} tone="info" loading={busy} />
            )}
            <KpiCard label="Units attempted" value={<span className="num">{formatNumber(summary?.unitsAttempted)}</span>} loading={busy} />
            <KpiCard label="Units passed" value={<span className="num">{formatNumber(summary?.unitsPassed)}</span>} tone="success" loading={busy} />
          </div>
          <Card padded={false}>
            <ResultsTable rows={rows} loading={busy} caption="Published results for the selected semester" />
          </Card>
          {pending > 0 && (
            <p className="text-sm text-ink-muted">
              <span className="num">{pending}</span> registered {pending === 1 ? 'course is' : 'courses are'} not yet published.
            </p>
          )}
        </>
      )}
    </>
  );
}

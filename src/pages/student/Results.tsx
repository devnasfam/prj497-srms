import { useState } from 'react';
import { FileText } from 'lucide-react';
import { formatGpa, formatNumber, formatPercent } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { ButtonLink, Card, EmptyState, Field, PageHeader, Select } from '@/ui';
import { LoadError, ResultsTable, StatBand } from './parts';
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
          <StatBand
            label="Summary for the selected semester"
            loading={busy}
            items={[
              ...(gpaOn
                ? [{ label: 'Semester GPA', value: formatGpa(summary?.gpa) }, { label: 'CGPA at this point', value: formatGpa(summary?.cgpa) }]
                : [{ label: 'Average score', value: formatPercent(summary?.averageScore) }]),
              { label: 'Units attempted', value: formatNumber(summary?.unitsAttempted) },
              { label: 'Units passed', value: formatNumber(summary?.unitsPassed) },
            ]}
          />
          <Card padded={false}>
            <ResultsTable rows={rows} loading={busy} gpa={gpaOn} caption="Published results for the selected semester" />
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

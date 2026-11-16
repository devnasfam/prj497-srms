import { BookOpen, GraduationCap, Layers, TrendingUp } from 'lucide-react';
import { useProfile } from '@/auth/context';
import { formatGpa, formatNumber, formatPercent } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { ButtonLink, Card, CardHeader, EmptyState, KpiCard, PageHeader } from '@/ui';
import { ChartCard, Lines } from '@/ui/charts';
import { CourseStatusTable, LoadError } from './parts';
import { semesterLabel, useStudentData } from './useStudentData';

export default function Overview() {
  const profile = useProfile();
  const { settings, semester } = useInstitution();
  const { data, loading, error, reload } = useStudentData();

  const gpaOn = settings?.gradingScheme.gpaEnabled !== false;
  const latest = data?.latest ?? null;
  const current = data && semester ? data.registrations.filter((r) => r.semesterId === semester.id) : [];
  const publishedIds = new Set(data?.results.map((r) => r.id));
  const trend = (data?.summaries ?? []).map((s) => ({ semester: semesterLabel(s), gpa: s.gpa, cgpa: s.cgpa }));
  const busy = loading && !data;

  return (
    <>
      <PageHeader
        title={`Welcome, ${profile.fullName.split(' ')[0]}`}
        description={semester ? `${semester.sessionName} session, ${semester.name}` : 'No current semester is set.'}
        actions={<ButtonLink to="/student/results">View results</ButtonLink>}
      />
      {error && <LoadError error={error} retry={reload} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {gpaOn ? (
          <>
            <KpiCard label="CGPA" value={<span className="num">{formatGpa(latest?.cgpa)}</span>} icon={GraduationCap} tone="info" loading={busy} />
            <KpiCard label="Latest semester GPA" value={<span className="num">{formatGpa(latest?.gpa)}</span>} hint={latest ? semesterLabel(latest) : undefined} icon={TrendingUp} loading={busy} />
          </>
        ) : (
          <KpiCard label="Average score" value={<span className="num">{formatPercent(latest?.averageScore)}</span>} hint={latest ? semesterLabel(latest) : undefined} icon={TrendingUp} tone="info" loading={busy} />
        )}
        <KpiCard label="Units passed" value={<span className="num">{formatNumber(latest?.cumulativeUnitsPassed)}</span>} icon={Layers} tone="success" loading={busy} />
        <KpiCard label="Courses this semester" value={<span className="num">{formatNumber(data ? current.length : null)}</span>} icon={BookOpen} loading={busy} />
      </div>
      {!gpaOn && <p className="text-sm text-ink-muted">This institution reports percentages, so no GPA is shown.</p>}

      <Card padded={false}>
        <CardHeader title="This semester's courses" description="A score appears only after the result is published." divided />
        {!busy && current.length === 0 ? (
          <EmptyState icon={BookOpen} title="No courses registered" body="You have no course registrations for the current semester." />
        ) : (
          <CourseStatusTable rows={busy ? undefined : current} publishedIds={publishedIds} caption="Courses registered this semester" />
        )}
      </Card>

      {gpaOn && (
        <ChartCard title="GPA trend" description="Semester GPA and CGPA from published results." loading={busy} empty={trend.length === 0} emptyBody="The trend appears after your first published semester.">
          <Lines data={trend} xKey="semester" series={[{ key: 'gpa', label: 'GPA' }, { key: 'cgpa', label: 'CGPA' }]} label="GPA and CGPA by semester" height={220} />
        </ChartCard>
      )}
    </>
  );
}

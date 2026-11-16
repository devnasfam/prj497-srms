import { BarChart3 } from 'lucide-react';
import type { ResultDoc } from '@shared/models';
import { formatNumber, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Card, CardHeader, EmptyState, KpiCard, PageHeader } from '@/ui';
import { Bars, ChartCard, Lines } from '@/ui/charts';
import { LoadError } from './parts';
import { gradeText, semesterLabel, useStudentData } from './useStudentData';

function CourseList({ title, rows }: { title: string; rows: ResultDoc[] }) {
  return (
    <Card padded={false}>
      <CardHeader title={title} divided />
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <span className="min-w-0">
              <span className="font-medium text-ink">{r.courseCode}</span>
              <span className="block truncate text-ink-muted">{r.courseTitle}</span>
            </span>
            <span className="num shrink-0 font-semibold text-ink">{formatScore(r.total)} <span className="text-ink-muted">{gradeText(r)}</span></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function Performance() {
  const { settings } = useInstitution();
  const { data, loading, error, reload } = useStudentData();
  const busy = loading && !data;
  const gpaOn = settings?.gradingScheme.gpaEnabled !== false;
  const summaries = data?.summaries ?? [];
  const latest = data?.latest ?? null;

  const trend = summaries.map((s) => ({ semester: semesterLabel(s), gpa: s.gpa, cgpa: s.cgpa, average: s.averageScore }));
  const graded = (data?.results ?? []).filter((r) => r.grade !== null && r.remark === 'none');
  const bands = [...(settings?.gradingScheme.bands ?? [])].sort((a, b) => b.min - a.min);
  const grades = bands.map((b) => ({ grade: b.grade, courses: graded.filter((r) => r.grade === b.grade).length }));
  const scored = graded.filter((r) => r.total !== null).sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
  const weakest = scored.slice(3).slice(-3).reverse();

  if (data && data.results.length === 0) {
    return (
      <>
        <PageHeader title="Performance" description="How your published results have moved over time." />
        <Card><EmptyState icon={BarChart3} title="Nothing to chart yet" body="Your performance appears after your first results are published." /></Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Performance" description="How your published results have moved over time." />
      {error && <LoadError error={error} retry={reload} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Units passed" value={<span className="num">{formatNumber(latest?.cumulativeUnitsPassed)}</span>} tone="success" loading={busy} />
        <KpiCard label="Units attempted" value={<span className="num">{formatNumber(latest?.cumulativeUnits)}</span>} loading={busy} />
        <KpiCard label="Published results" value={<span className="num">{formatNumber(data?.results.length)}</span>} loading={busy} />
        <KpiCard label="Semesters" value={<span className="num">{formatNumber(data ? summaries.length : null)}</span>} loading={busy} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {gpaOn && (
          <ChartCard title="GPA and CGPA" description="By semester." loading={busy} empty={trend.length === 0}>
            <Lines data={trend} xKey="semester" series={[{ key: 'gpa', label: 'GPA' }, { key: 'cgpa', label: 'CGPA' }]} label="GPA and CGPA by semester" />
          </ChartCard>
        )}
        <ChartCard title="Average score" description="Mean total per semester." loading={busy} empty={trend.length === 0}>
          <Lines data={trend} xKey="semester" series={[{ key: 'average', label: 'Average score' }]} label="Average score by semester" domain={[0, 100]} />
        </ChartCard>
        <ChartCard title="Grade distribution" description="All published results." loading={busy} empty={graded.length === 0}>
          <Bars data={grades} xKey="grade" series={[{ key: 'courses', label: 'Courses' }]} label="Number of courses per grade" />
        </ChartCard>
      </div>
      {scored.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <CourseList title="Strongest courses" rows={scored.slice(0, 3)} />
          {weakest.length > 0 && <CourseList title="Weakest courses" rows={weakest} />}
        </div>
      )}
    </>
  );
}

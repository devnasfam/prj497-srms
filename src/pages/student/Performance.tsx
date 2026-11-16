import { BarChart3 } from 'lucide-react';
import type { ResultDoc } from '@shared/models';
import { formatGpa, formatNumber, formatPercent, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Card, CardHeader, EmptyState, PageHeader, cx } from '@/ui';
import { Bars, ChartCard, Lines } from '@/ui/charts';
import { LoadError, OutOf, StatBand } from './parts';
import { gpaScaleMax, gradeText, shortSemester, useStudentData } from './useStudentData';

function CourseList({ title, rows }: { title: string; rows: ResultDoc[] }) {
  return (
    <section className="min-w-0">
      <h3 className="px-5 pt-4 pb-2 text-sm font-medium text-ink-muted">{title}</h3>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex min-h-14 items-center justify-between gap-4 px-5 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="font-medium text-ink">{r.courseCode}</span>
              <span className="block truncate text-ink-muted">{r.courseTitle}</span>
            </span>
            <span className="num flex shrink-0 items-baseline gap-2 font-semibold text-ink">
              {formatScore(r.total)}
              <span className="w-8 text-right font-medium text-ink-muted">{gradeText(r)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Performance() {
  const { settings } = useInstitution();
  const { data, loading, error, reload } = useStudentData();
  const busy = loading && !data;
  const gpaOn = settings?.gradingScheme.gpaEnabled !== false;
  const scaleMax = gpaScaleMax(settings);
  const summaries = data?.summaries ?? [];
  const latest = data?.latest ?? null;

  const trend = summaries.map((s) => ({ semester: shortSemester(s), gpa: s.gpa, cgpa: s.cgpa, average: s.averageScore }));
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
      <StatBand
        label="Record to date"
        loading={busy}
        items={[
          gpaOn
            ? { label: 'Cumulative GPA', value: formatGpa(latest?.cgpa), hint: scaleMax !== null ? `Scale of ${formatGpa(scaleMax)}` : undefined }
            : { label: 'Average score', value: formatPercent(latest?.averageScore), hint: latest ? shortSemester(latest) : undefined },
          { label: 'Units passed', value: <OutOf value={latest?.cumulativeUnitsPassed} total={latest?.cumulativeUnits} /> },
          { label: 'Published results', value: formatNumber(data?.results.length) },
          { label: 'Semesters', value: formatNumber(data ? summaries.length : null) },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          {gpaOn ? (
            <ChartCard title="GPA by semester" description="Semester GPA against your cumulative GPA." loading={busy} empty={trend.length === 0}>
              <Lines
                data={trend}
                xKey="semester"
                series={[{ key: 'gpa', label: 'Semester GPA', color: 'var(--color-chart-1)' }, { key: 'cgpa', label: 'CGPA', color: 'var(--color-chart-4)' }]}
                label="GPA and CGPA by semester"
                domain={scaleMax !== null ? [0, scaleMax] : undefined}
              />
            </ChartCard>
          ) : (
            <ChartCard title="Average score by semester" description="Mean total across published courses." loading={busy} empty={trend.length === 0}>
              <Lines data={trend} xKey="semester" series={[{ key: 'average', label: 'Average score', color: 'var(--color-chart-1)' }]} label="Average score by semester" domain={[0, 100]} />
            </ChartCard>
          )}
        </div>
        <div className="min-w-0">
          <ChartCard title="Grades earned" description="Courses per grade, all published results." loading={busy} empty={graded.length === 0}>
            <Bars data={grades} xKey="grade" series={[{ key: 'courses', label: 'Courses', color: 'var(--color-chart-1)' }]} label="Number of courses per grade" />
          </ChartCard>
        </div>
      </div>
      {scored.length > 0 && (
        <Card padded={false}>
          <CardHeader title="Courses by score" description="Your highest and lowest published totals." divided />
          <div className={cx('grid divide-y divide-line', weakest.length > 0 && 'md:grid-cols-2 md:divide-x md:divide-y-0')}>
            <CourseList title="Highest" rows={scored.slice(0, 3)} />
            {weakest.length > 0 && <CourseList title="Lowest" rows={weakest} />}
          </div>
        </Card>
      )}
    </>
  );
}

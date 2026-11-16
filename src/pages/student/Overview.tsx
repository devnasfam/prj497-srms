import type { ReactNode } from 'react';
import { BookOpen } from 'lucide-react';
import { useProfile } from '@/auth/context';
import { formatGpa, formatNumber, formatPercent } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { ButtonLink, Card, CardHeader, EmptyState, PageHeader, Skeleton } from '@/ui';
import { ChartCard, Lines } from '@/ui/charts';
import { CourseStatusTable, LoadError } from './parts';
import { gpaScaleMax, shortSemester, useStudentData } from './useStudentData';

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 px-5 py-3 sm:px-6">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="num text-base font-semibold text-ink">{children}</dd>
    </div>
  );
}

const quiet = (text: string) => <span className="font-normal text-ink-muted">{text}</span>;

/** "Up 0.40 from 24/25 S2": how the latest figure moved, in words so no sign or colour is needed. */
function movement(now: number | null | undefined, before: number | null | undefined, from: string, digits: number) {
  if (now == null || before == null) return null;
  const change = now - before;
  if (Math.abs(change) < 0.5 / 10 ** digits) return `Level with ${from}`;
  return `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change).toFixed(digits)} from ${from}`;
}

export default function Overview() {
  const profile = useProfile();
  const { settings, semester } = useInstitution();
  const { data, loading, error, reload } = useStudentData();

  const gpaOn = settings?.gradingScheme.gpaEnabled !== false;
  const scaleMax = gpaScaleMax(settings);
  const summaries = data?.summaries ?? [];
  const latest = data?.latest ?? null;
  const previous = summaries.length > 1 ? summaries[summaries.length - 2] : null;
  const current = data && semester ? data.registrations.filter((r) => r.semesterId === semester.id) : [];
  const publishedIds = new Set(data?.results.map((r) => r.id));
  const publishedNow = current.filter((r) => publishedIds.has(r.id)).length;
  const trend = summaries.map((s) => ({ semester: shortSemester(s), gpa: s.gpa, cgpa: s.cgpa }));
  const busy = loading && !data;

  const lead = gpaOn ? latest?.cgpa : latest?.averageScore;
  const moved = previous
    ? gpaOn
      ? movement(latest?.gpa, previous.gpa, shortSemester(previous), 2)
      : movement(latest?.averageScore, previous.averageScore, shortSemester(previous), 1)
    : null;
  const fill = gpaOn ? (lead != null && scaleMax ? (lead / scaleMax) * 100 : 0) : (lead ?? 0);

  return (
    <>
      <PageHeader
        title={`Welcome, ${profile.fullName.split(' ')[0]}`}
        description={semester ? `${semester.sessionName} session, ${semester.name}` : 'No current semester is set.'}
        actions={<ButtonLink to="/student/results">View results</ButtonLink>}
      />
      {error && <LoadError error={error} retry={reload} />}

      <section aria-label="Academic standing" className="grid overflow-hidden rounded-lg border border-line bg-surface shadow-card lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="p-5 sm:p-6">
          <h2 className="text-sm font-normal text-ink-muted">{gpaOn ? 'Cumulative GPA' : 'Average score, latest semester'}</h2>
          {busy ? (
            <Skeleton className="mt-2 h-14 w-40" />
          ) : (
            <p className="mt-1 flex items-baseline gap-2">
              <span className="num text-5xl leading-none font-semibold tracking-tight text-ink sm:text-6xl">{gpaOn ? formatGpa(lead) : formatPercent(lead)}</span>
              {gpaOn && scaleMax !== null && <span className="num text-sm text-ink-muted">of {formatGpa(scaleMax)}</span>}
            </p>
          )}
          <div className="mt-5 h-1 w-full max-w-sm overflow-hidden rounded-full bg-paper-deep" aria-hidden="true">
            <div className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.max(0, Math.min(100, fill))}%` }} />
          </div>
          {busy ? (
            <Skeleton className="mt-4 h-5 w-56" />
          ) : (
            <p className="mt-4 text-sm text-ink-soft">
              {!latest ? 'Your standing appears after your first published semester.' : gpaOn ? (
                <>
                  Latest semester GPA <span className="num font-semibold text-ink">{formatGpa(latest.gpa)}</span>
                  <span className="num text-ink-muted"> in {shortSemester(latest)}{moved ? `. ${moved}.` : '.'}</span>
                </>
              ) : (
                <span className="num text-ink-muted">{shortSemester(latest)}{moved ? `. ${moved}.` : '.'} This institution reports percentages, so no GPA is shown.</span>
              )}
            </p>
          )}
        </div>
        <dl className="divide-y divide-line border-t border-line lg:border-t-0 lg:border-l">
          <Line label="Units passed">
            {busy ? <Skeleton className="h-5 w-16" /> : <>{formatNumber(latest?.cumulativeUnitsPassed)} {quiet(`of ${formatNumber(latest?.cumulativeUnits)}`)}</>}
          </Line>
          <Line label="Courses this semester">{busy ? <Skeleton className="h-5 w-8" /> : formatNumber(data ? current.length : null)}</Line>
          <Line label="Results published this semester">
            {busy ? <Skeleton className="h-5 w-16" /> : <>{formatNumber(data ? publishedNow : null)} {quiet(`of ${formatNumber(data ? current.length : null)}`)}</>}
          </Line>
        </dl>
      </section>

      <Card padded={false}>
        <CardHeader title="This semester's courses" description="A score appears only after the result is published." divided />
        {!busy && current.length === 0 ? (
          <EmptyState icon={BookOpen} title="No courses registered" body="You have no course registrations for the current semester." />
        ) : (
          <CourseStatusTable rows={busy ? undefined : current} publishedIds={publishedIds} caption="Courses registered this semester" />
        )}
      </Card>

      {gpaOn && (
        <ChartCard title="GPA trend" description="Semester GPA and cumulative GPA from published results." loading={busy} empty={trend.length === 0} emptyBody="The trend appears after your first published semester.">
          <Lines
            data={trend}
            xKey="semester"
            series={[{ key: 'gpa', label: 'Semester GPA', color: 'var(--color-chart-1)' }, { key: 'cgpa', label: 'CGPA', color: 'var(--color-chart-4)' }]}
            label="GPA and CGPA by semester"
            height={220}
            domain={scaleMax !== null ? [0, scaleMax] : undefined}
          />
        </ChartCard>
      )}
    </>
  );
}

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, FileText, Printer } from 'lucide-react';
import { COLLECTIONS, type DepartmentDoc, type ProgrammeDoc, type StudentDoc } from '@shared/models';
import { useProfile } from '@/auth/context';
import { getDocById, useAsync } from '@/lib/data';
import { formatDate, formatGpa, formatNumber, formatPercent, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Button, ButtonLink, Card, EmptyState, PageHeader, Skeleton } from '@/ui';
import { LoadError } from './parts';
import { gradeText, qualityPoints, useStudentData } from './useStudentData';
import './result-sheet.css';

/** One line of the particulars: label left, value right, on a hairline. */
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className="num text-right font-medium text-ink">{value}</dd>
    </div>
  );
}

const TH = 'py-2 pr-4 font-medium last:pr-0';
const TD = 'py-2.5 pr-4 align-top last:pr-0';

export default function ResultSheet() {
  const { semesterId = '' } = useParams();
  const profile = useProfile();
  const { settings } = useInstitution();
  const record = useStudentData();
  const [generatedAt] = useState(() => Date.now());
  const who = useAsync(profile.studentId ? `sheet-student:${profile.studentId}` : null, async () => {
    const student = await getDocById<StudentDoc>(COLLECTIONS.students, profile.studentId!);
    const [department, programme] = student
      ? await Promise.all([
          getDocById<DepartmentDoc>(COLLECTIONS.departments, student.departmentId),
          getDocById<ProgrammeDoc>(COLLECTIONS.programmes, student.programmeId),
        ])
      : [null, null];
    return { student, department, programme };
  });

  const data = record.data;
  const error = record.error ?? who.error;
  const busy = (record.loading && !data) || (who.loading && !who.data);
  const rows = data?.results.filter((r) => r.semesterId === semesterId) ?? [];
  const summary = data?.summaries.find((s) => s.semesterId === semesterId) ?? null;
  const registered = data?.registrations.filter((r) => r.semesterId === semesterId && r.status === 'registered').length ?? 0;
  const head = summary ?? rows[0] ?? null;
  const publishedAt = rows.reduce<number | null>((max, r) => (r.publishedAt !== null && (max === null || r.publishedAt > max) ? r.publishedAt : max), null);
  const gpaOn = settings?.gradingScheme.gpaEnabled !== false;
  const student = who.data?.student;
  const bands = [...(settings?.gradingScheme.bands ?? [])].sort((a, b) => b.min - a.min);

  return (
    <>
      <PageHeader
        title="Result sheet"
        breadcrumbs={[{ label: 'My results', to: '/student/results' }, { label: 'Result sheet' }]}
        actions={
          rows.length > 0 ? (
            <>
              <Button variant="secondary" leftIcon={<Printer className="size-4" />} onClick={() => window.print()}>Print</Button>
              <Button leftIcon={<Download className="size-4" />} onClick={() => window.print()}>Download PDF</Button>
            </>
          ) : undefined
        }
      />
      {error && <LoadError error={error} retry={() => { record.reload(); who.reload(); }} />}
      {busy && <Skeleton className="h-96 w-full" />}
      {!busy && !error && rows.length === 0 && (
        <Card>
          <EmptyState icon={FileText} title="Not yet published" body="There are no published results for this semester." action={<ButtonLink to="/student/results" variant="secondary">Back to results</ButtonLink>} />
        </Card>
      )}
      {!busy && rows.length > 0 && head && (
        <>
          <p className="no-print text-sm text-ink-muted">To save a copy, choose Download PDF, then pick "Save as PDF" as the printer.</p>
          <article className="result-sheet mx-auto w-full max-w-3xl rounded-lg border border-line bg-surface px-5 py-8 text-sm text-ink shadow-card sm:px-12 sm:py-12">
            {settings?.isDemo && (
              <p role="note" className="mb-8 rounded-sm border border-line-strong bg-warning-soft px-3 py-2 text-center text-xs font-medium text-warning-ink">
                Demonstration data. Not an official transcript.
              </p>
            )}

            <div className="flex items-center gap-4 border-b-2 border-ink pb-5">
              {settings?.logoUrl && <img src={settings.logoUrl} alt="" className="size-14 shrink-0 object-contain sm:size-16" />}
              <div className="min-w-0">
                <h2 className="font-serif text-2xl leading-tight font-semibold text-ink sm:text-3xl">{settings?.name ?? ''}</h2>
                <p className="mt-1 font-serif text-base text-ink-soft">Statement of semester results</p>
              </div>
              <p className="num ml-auto hidden shrink-0 text-right text-ink-soft sm:block">
                {head.sessionName}
                <span className="block">{head.semesterName}</span>
              </p>
            </div>

            <dl className="grid grid-cols-1 gap-x-12 py-5 sm:grid-cols-2">
              <Detail label="Student name" value={student?.fullName ?? profile.fullName} />
              <Detail label="Registration number" value={student?.regNo ?? rows[0].regNo} />
              <Detail label="Department" value={who.data?.department?.name ?? formatScore(null)} />
              <Detail label="Programme" value={who.data?.programme?.name ?? formatScore(null)} />
              <Detail label="Session" value={head.sessionName} />
              <Detail label="Semester" value={head.semesterName} />
            </dl>

            <h3 className="mt-2 font-serif text-lg font-semibold text-ink">Courses and grades</h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse">
                <thead>
                  <tr className="border-y border-ink text-left text-ink-soft">
                    <th scope="col" className={TH}>Code</th>
                    <th scope="col" className={TH}>Course title</th>
                    <th scope="col" className={`${TH} text-right`}>Units</th>
                    <th scope="col" className={`${TH} text-right`}>Total</th>
                    <th scope="col" className={`${TH} text-center`}>Grade</th>
                    {gpaOn && <th scope="col" className={`${TH} text-right`}>Point</th>}
                    {gpaOn && <th scope="col" className={`${TH} text-right`}>Quality points</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-line">
                      <td className={`${TD} font-medium whitespace-nowrap`}>{r.courseCode}</td>
                      <td className={TD}>{r.courseTitle}</td>
                      <td className={`${TD} num text-right`}>{r.units}</td>
                      <td className={`${TD} num text-right`}>{formatScore(r.total)}</td>
                      <td className={`${TD} text-center font-semibold`}>{gradeText(r)}</td>
                      {gpaOn && <td className={`${TD} num text-right`}>{formatScore(r.point)}</td>}
                      {gpaOn && <td className={`${TD} num text-right`}>{formatNumber(qualityPoints(r))}</td>}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-b-2 border-ink font-semibold">
                    <td className={TD}>Total</td>
                    <td className={`${TD} num font-normal text-ink-muted`}>{rows.length} {rows.length === 1 ? 'course' : 'courses'}</td>
                    <td className={`${TD} num text-right`}>{formatNumber(rows.reduce((n, r) => n + r.units, 0))}</td>
                    <td className={TD} />
                    <td className={TD} />
                    {gpaOn && <td className={TD} />}
                    {gpaOn && <td className={`${TD} num text-right`}>{formatNumber(summary?.qualityPoints)}</td>}
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid gap-x-12 gap-y-6 py-6 sm:grid-cols-2">
              <section>
                <h3 className="font-serif text-lg font-semibold text-ink">Grading scale</h3>
                <table className="mt-2 w-full border-collapse text-xs text-ink-soft">
                  <tbody>
                    {bands.map((b) => (
                      <tr key={b.grade} className="border-b border-line">
                        <td className="w-10 py-1.5 font-semibold text-ink">{b.grade}</td>
                        <td className="num py-1.5">{b.min} to {b.max}</td>
                        {gpaOn && <td className="num py-1.5 text-right">{b.point} {b.point === 1 ? 'point' : 'points'}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {settings && <p className="num mt-2 text-xs text-ink-muted">Pass mark {settings.gradingScheme.passMark}. {settings.gradingScheme.name}.</p>}
              </section>
              <section>
                <h3 className="font-serif text-lg font-semibold text-ink">Summary</h3>
                <dl className="mt-2">
                  <Detail label="Units attempted" value={formatNumber(summary?.unitsAttempted)} />
                  <Detail label="Units passed" value={formatNumber(summary?.unitsPassed)} />
                  {gpaOn ? (
                    <>
                      <Detail label="Quality points" value={formatNumber(summary?.qualityPoints)} />
                      <Detail label="Semester GPA" value={formatGpa(summary?.gpa)} />
                    </>
                  ) : (
                    <Detail label="Average score" value={formatPercent(summary?.averageScore)} />
                  )}
                </dl>
                {gpaOn && (
                  <p className="flex items-baseline justify-between gap-4 border-b-2 border-ink py-2.5 font-semibold text-ink">
                    <span>Cumulative GPA</span>
                    <span className="num font-serif text-2xl leading-none">{formatGpa(summary?.cgpa)}</span>
                  </p>
                )}
              </section>
            </div>

            <dl className="grid grid-cols-1 gap-x-8 gap-y-3 border-t border-line pt-4 text-xs sm:grid-cols-3">
              {[
                ['Publication status', rows.length >= registered ? 'Published' : `${rows.length} of ${registered} courses published`],
                ['Published on', formatDate(publishedAt)],
                ['Generated on', formatDate(generatedAt)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="num mt-0.5 font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-xs text-ink-muted">
              Generated by Marksheet from published results only.
              {settings?.isDemo && ' Demonstration data. Not an official transcript.'}
            </p>
          </article>
        </>
      )}
    </>
  );
}

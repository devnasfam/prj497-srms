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
import { gradeText, useStudentData } from './useStudentData';
import './result-sheet.css';

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs tracking-wide text-ink-muted uppercase">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}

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
          <article className="result-sheet mx-auto w-full max-w-3xl rounded-lg border border-line bg-surface p-5 font-serif text-ink shadow-card sm:p-10">
            <div className="border-b-2 border-ink pb-4 text-center">
              <h2 className="text-2xl font-semibold sm:text-3xl">{settings?.name ?? ''}</h2>
              <p className="mt-1 text-sm tracking-widest uppercase text-ink-soft">Semester result report</p>
              {settings?.isDemo && <p className="mt-2 text-sm font-semibold text-danger-ink">Demonstration data. Not an official transcript.</p>}
            </div>

            <dl className="grid grid-cols-1 gap-x-8 gap-y-3 py-5 text-sm sm:grid-cols-2">
              <Detail label="Student name" value={student?.fullName ?? profile.fullName} />
              <Detail label="Registration number" value={student?.regNo ?? rows[0].regNo} />
              <Detail label="Department" value={who.data?.department?.name ?? formatScore(null)} />
              <Detail label="Programme" value={who.data?.programme?.name ?? formatScore(null)} />
              <Detail label="Session" value={head.sessionName} />
              <Detail label="Semester" value={head.semesterName} />
            </dl>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] border-collapse text-sm">
                <thead>
                  <tr className="border-y border-ink text-left">
                    <th className="py-2 pr-3 font-semibold">Code</th>
                    <th className="py-2 pr-3 font-semibold">Course title</th>
                    <th className="py-2 pr-3 text-right font-semibold">Units</th>
                    <th className="py-2 pr-3 text-right font-semibold">Total</th>
                    <th className="py-2 pr-3 text-center font-semibold">Grade</th>
                    <th className="py-2 text-right font-semibold">Point</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-line">
                      <td className="py-2 pr-3 whitespace-nowrap">{r.courseCode}</td>
                      <td className="py-2 pr-3">{r.courseTitle}</td>
                      <td className="num py-2 pr-3 text-right">{r.units}</td>
                      <td className="num py-2 pr-3 text-right">{formatScore(r.total)}</td>
                      <td className="py-2 pr-3 text-center font-semibold">{gradeText(r)}</td>
                      <td className="num py-2 text-right">{formatScore(r.point)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="grid grid-cols-2 gap-x-8 gap-y-3 border-b border-line py-5 text-sm sm:grid-cols-4">
              <Detail label="Units attempted" value={formatNumber(summary?.unitsAttempted)} />
              <Detail label="Units passed" value={formatNumber(summary?.unitsPassed)} />
              {gpaOn ? (
                <>
                  <Detail label="Quality points" value={formatNumber(summary?.qualityPoints)} />
                  <Detail label="GPA" value={formatGpa(summary?.gpa)} />
                  <Detail label="CGPA" value={formatGpa(summary?.cgpa)} />
                </>
              ) : (
                <Detail label="Average score" value={formatPercent(summary?.averageScore)} />
              )}
            </dl>

            <dl className="grid grid-cols-1 gap-x-8 gap-y-3 pt-5 text-sm sm:grid-cols-3">
              <Detail label="Publication status" value={rows.length >= registered ? 'Published' : `${rows.length} of ${registered} courses published`} />
              <Detail label="Published on" value={formatDate(publishedAt)} />
              <Detail label="Generated on" value={formatDate(generatedAt)} />
            </dl>
            {settings?.isDemo && <p className="mt-6 text-center text-xs text-ink-muted">Demonstration data. Not an official transcript.</p>}
          </article>
        </>
      )}
    </>
  );
}

import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { orderBy, where } from 'firebase/firestore';
import { REMARK_CODE } from '@shared/grading';
import { COLLECTIONS, type RegistrationDoc, type ResultDoc, type StudentDoc, type SummaryDoc, type UserDoc } from '@shared/models';
import { getDocById, listDocs, useAsync } from '@/lib/data';
import { EMPTY, formatDate, formatGpa, formatNumber, formatScore } from '@/lib/format';
import { AccountStatusBadge, Alert, Badge, Button, ButtonLink, Card, CardHeader, DataTable, EmptyState, PageHeader, Skeleton, type Column } from '@/ui';
import { AccountControls } from './people/AccountControls';
import { nameOf, titleCase, useDepartments, useProgrammes, useSessions } from './people/lookups';
import { EditStudentModal } from './people/StudentForms';
import { StatBand } from './results/StatBand';

const crumbs = [{ label: 'Students', to: '/admin/students' }];

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words text-ink">{children}</dd>
    </div>
  );
}

const registrationColumns: Column<RegistrationDoc>[] = [
  { key: 'code', header: 'Course', cell: (row) => <div className="min-w-32"><p className="num font-medium text-ink">{row.courseCode}</p><p className="max-w-72 truncate text-sm text-ink-muted">{row.courseTitle}</p></div> },
  { key: 'semester', header: 'Semester', hideBelow: 'sm', cell: (row) => `${row.sessionName}, ${row.semesterName}` },
  { key: 'units', header: 'Units', align: 'right', cell: (row) => row.units },
  { key: 'status', header: 'Status', cell: (row) => <Badge tone={row.status === 'registered' ? 'success' : 'neutral'}>{titleCase(row.status)}</Badge> },
];
const resultColumns: Column<ResultDoc>[] = [
  { key: 'code', header: 'Course', cell: (row) => <div className="min-w-32"><p className="num font-medium text-ink">{row.courseCode}</p><p className="max-w-72 truncate text-sm text-ink-muted">{row.courseTitle}</p></div> },
  { key: 'semester', header: 'Semester', hideBelow: 'md', cell: (row) => `${row.sessionName}, ${row.semesterName}` },
  { key: 'units', header: 'Units', align: 'right', hideBelow: 'sm', cell: (row) => row.units },
  { key: 'ca', header: 'CA', align: 'right', hideBelow: 'sm', cell: (row) => formatScore(row.ca) },
  { key: 'exam', header: 'Exam', align: 'right', hideBelow: 'sm', cell: (row) => formatScore(row.exam) },
  { key: 'total', header: 'Total', align: 'right', cell: (row) => formatScore(row.total) },
  { key: 'grade', header: 'Grade', align: 'center', cell: (row) => <span className="num">{row.grade ?? (REMARK_CODE[row.remark] || EMPTY)}</span> },
];
const summaryColumns: Column<SummaryDoc>[] = [
  { key: 'semester', header: 'Semester', cell: (row) => `${row.sessionName}, ${row.semesterName}` },
  { key: 'courses', header: 'Courses', align: 'right', hideBelow: 'sm', cell: (row) => row.courses },
  { key: 'units', header: 'Units passed', align: 'right', hideBelow: 'sm', cell: (row) => `${row.unitsPassed} / ${row.unitsAttempted}` },
  { key: 'gpa', header: 'GPA', align: 'right', cell: (row) => formatGpa(row.gpa) },
  { key: 'cgpa', header: 'CGPA', align: 'right', cell: (row) => formatGpa(row.cgpa) },
];

export default function StudentDetail() {
  const { id = '' } = useParams();
  const departments = useDepartments();
  const programmes = useProgrammes();
  const sessions = useSessions();
  const [editing, setEditing] = useState(false);

  const record = useAsync(`student:${id}`, async () => {
    const student = await getDocById<StudentDoc>(COLLECTIONS.students, id);
    const user = student ? await getDocById<UserDoc>(COLLECTIONS.users, student.userUid) : null;
    return { student, user };
  });
  const academic = useAsync(`student:${id}:academic`, async () => {
    const all = { pageSize: 200 };
    const [registrations, results, summaries] = await Promise.all([
      listDocs<RegistrationDoc>(COLLECTIONS.registrations, [where('studentId', '==', id), orderBy('semesterOrder', 'desc')], all),
      listDocs<ResultDoc>(COLLECTIONS.results, [where('studentId', '==', id), where('published', '==', true)], all),
      listDocs<SummaryDoc>(COLLECTIONS.summaries, [where('studentId', '==', id), orderBy('semesterOrder')], all),
    ]);
    const sorted = results.items.sort((a, b) => b.semesterOrder - a.semesterOrder || a.courseCode.localeCompare(b.courseCode));
    return { registrations: registrations.items, results: sorted, summaries: summaries.items };
  });

  const student = record.data?.student;
  const user = record.data?.user;
  const latest = academic.data?.summaries.at(-1);

  if (record.error) return <><PageHeader title="Student" breadcrumbs={crumbs} /><Alert tone="danger">{record.error.message}</Alert></>;
  if (!record.data) return <><PageHeader title="Student" breadcrumbs={crumbs} /><Card><Skeleton className="h-32 w-full" /></Card></>;
  if (!student) {
    return (
      <>
        <PageHeader title="Student" breadcrumbs={crumbs} />
        <EmptyState title="Student not found" body="This record does not exist." action={<ButtonLink to="/admin/students" variant="secondary">Back to students</ButtonLink>} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={student.fullName}
        description={student.regNo}
        breadcrumbs={[...crumbs, { label: student.fullName }]}
        actions={<Button variant="secondary" leftIcon={<Pencil aria-hidden className="size-4" />} onClick={() => setEditing(true)}>Edit</Button>}
      />
      <StatBand
        className="mb-6"
        loading={academic.loading}
        items={[
          { label: 'CGPA', value: formatGpa(latest?.cgpa) },
          { label: 'Latest GPA', value: formatGpa(latest?.gpa), hint: latest ? `${latest.sessionName}, ${latest.semesterName}` : undefined },
          { label: 'Published results', value: formatNumber(academic.data?.results.length) },
          { label: 'Registered courses', value: formatNumber(academic.data?.registrations.length) },
        ]}
      />
      <Card>
        <CardHeader title="Profile" />
        <dl className="grid grid-cols-2 gap-x-8 gap-y-5 lg:grid-cols-4">
          <Detail label="Registration number"><span className="num">{student.regNo}</span></Detail>
          <Detail label="Email">{student.email}</Detail>
          <Detail label="Enrolment status"><Badge tone={student.status === 'active' ? 'success' : 'neutral'}>{titleCase(student.status)}</Badge></Detail>
          <Detail label="Department">{nameOf(departments.data, student.departmentId)}</Detail>
          <Detail label="Programme">{nameOf(programmes.data, student.programmeId)}</Detail>
          <Detail label="Level"><span className="num">{student.level}</span></Detail>
          <Detail label="Admission session">{nameOf(sessions.data, student.admissionSessionId) || EMPTY}</Detail>
          <Detail label="Registered on">{formatDate(student.createdAt)}</Detail>
        </dl>
        <div className="mt-5 border-t border-line pt-5">
        <CardHeader title="Account" description="The sign-in account that belongs to this student." action={user && <AccountStatusBadge status={user.status} />} />
        {user
          ? <AccountControls uid={user.uid} name={student.fullName} status={user.status} onChanged={record.reload} />
          : <Alert tone="warning">No account record was found for this student.</Alert>}
        </div>
      </Card>

      {academic.error && <Alert tone="danger" className="mt-6">{academic.error.message}</Alert>}
      <Card padded={false} className="mt-6">
        <CardHeader divided title="Semester summaries" description="Built from published results only." />
        <DataTable columns={summaryColumns} rows={academic.data?.summaries} loading={academic.loading} rowKey={(row) => row.id} empty={<EmptyState title="No summaries yet" body="A summary appears when results are published." />} />
      </Card>
      <Card padded={false} className="mt-6">
        <CardHeader divided title="Published results" />
        <DataTable columns={resultColumns} rows={academic.data?.results} loading={academic.loading} rowKey={(row) => row.id} empty={<EmptyState title="No published results" />} />
      </Card>
      <Card padded={false} className="mt-6">
        <CardHeader divided title="Registered courses" />
        <DataTable columns={registrationColumns} rows={academic.data?.registrations} loading={academic.loading} rowKey={(row) => row.id} empty={<EmptyState title="No course registrations" />} />
      </Card>

      {editing && <EditStudentModal student={student} departments={departments.data} programmes={programmes.data} onClose={() => setEditing(false)} onDone={record.reload} />}
    </>
  );
}

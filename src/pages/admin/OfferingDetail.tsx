import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { orderBy, where } from 'firebase/firestore';
import { UserPlus, Users } from 'lucide-react';
import { REMARK_CODE } from '@shared/grading';
import { COLLECTIONS, type OfferingDoc, type ResultDoc } from '@shared/models';
import { canChangeRegistrations } from '@shared/workflow';
import { getDocById, listDocs, useAction, useAsync } from '@/lib/data';
import { formatNumber, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, Button, ButtonLink, Card, CardHeader, ConfirmDialog, DataTable, EmptyState, PageHeader, Skeleton, StatusBadge, type Column } from '@/ui';
import { ChangeLecturersModal } from './results/ChangeLecturersModal';
import { RegisterStudentsModal } from './results/RegisterStudentsModal';
import { StatsPanel } from './results/StatsPanel';
import { semesterLabel } from './results/data';

const crumbs = [{ label: 'Course offerings', to: '/admin/offerings' }];

export default function OfferingDetail() {
  const { id = '' } = useParams();
  const { settings } = useInstitution();
  const offering = useAsync(`admin:offering:${id}`, () => getDocById<OfferingDoc>(COLLECTIONS.offerings, id));
  const results = useAsync(`admin:offering-results:${id}`, async () => {
    const page = await listDocs<ResultDoc>(COLLECTIONS.results, [where('offeringId', '==', id), orderBy('regNo')], { pageSize: 400 });
    return page.items;
  });
  const remove = useAction('registrations.remove', { successMessage: 'Student removed from the course.' });
  const [changing, setChanging] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [removing, setRemoving] = useState<ResultDoc | null>(null);

  const reload = () => {
    offering.reload();
    results.reload();
  };

  if (offering.error) return <><PageHeader title="Offering" breadcrumbs={crumbs} /><Alert tone="danger">{offering.error.message}</Alert></>;
  if (offering.data === undefined) return <><PageHeader title="Offering" breadcrumbs={crumbs} /><Skeleton className="h-64 w-full" /></>;
  const o = offering.data;
  if (o === null) {
    return (
      <>
        <PageHeader title="Offering not found" breadcrumbs={crumbs} />
        <EmptyState title="This offering does not exist" action={<ButtonLink to="/admin/offerings" variant="secondary">Back to offerings</ButtonLink>} />
      </>
    );
  }

  const open = canChangeRegistrations(o.status);
  const columns: Column<ResultDoc>[] = [
    { key: 'regNo', header: 'Reg. number', cell: (r) => <span className="num">{r.regNo}</span> },
    { key: 'name', header: 'Student', cell: (r) => r.studentName },
    { key: 'ca', header: `CA (${o.assessmentPolicy.caMax})`, cell: (r) => formatScore(r.ca), align: 'right' },
    { key: 'exam', header: `Exam (${o.assessmentPolicy.examMax})`, cell: (r) => formatScore(r.exam), align: 'right' },
    { key: 'total', header: 'Total', cell: (r) => formatScore(r.total), align: 'right' },
    { key: 'grade', header: 'Grade', cell: (r) => (r.remark !== 'none' ? REMARK_CODE[r.remark] : r.grade ?? formatScore(null)), align: 'center' },
    ...(open
      ? [{ key: 'remove', header: '', align: 'right' as const, cell: (r: ResultDoc) => <Button variant="ghost" size="sm" onClick={() => setRemoving(r)}>Remove</Button> }]
      : []),
  ];

  return (
    <>
      <PageHeader
        title={`${o.courseCode} ${o.courseTitle}`}
        description={<span className="num">{semesterLabel(o)} · Level {o.level} · {o.units} units · {formatNumber(o.enrollmentCount)} registered</span>}
        breadcrumbs={[...crumbs, { label: o.courseCode }]}
        actions={<StatusBadge status={o.status} />}
      />
      {o.status === 'returned' && o.reviewComment && <Alert tone="warning" title="Returned by the examination officer" className="mb-4">{o.reviewComment}</Alert>}

      <Card className="mb-6">
        <CardHeader
          title="Lecturers"
          description={<span className="num">Assessment split: CA {o.assessmentPolicy.caMax}, exam {o.assessmentPolicy.examMax}</span>}
          action={<Button variant="secondary" size="sm" onClick={() => setChanging(true)}>Change lecturers</Button>}
        />
        <ul className="flex flex-wrap gap-2">
          {o.lecturerNames.map((name) => <li key={name} className="rounded-sm border border-line bg-paper px-2.5 py-1 text-sm text-ink">{name}</li>)}
        </ul>
      </Card>

      {o.stats && o.stats.scored > 0 && (
        <Card className="mb-6">
          <CardHeader title="Statistics" description="Stored when the scores were last saved." />
          <StatsPanel stats={o.stats} scheme={o.gradingScheme ?? settings?.gradingScheme} />
        </Card>
      )}

      <Card padded={false}>
        <CardHeader
          divided
          title="Registered students"
          description={open ? 'Scores are read only here. Lecturers enter them.' : 'Registration is closed because results have been submitted.'}
          action={open ? <Button size="sm" leftIcon={<UserPlus aria-hidden className="size-4" />} onClick={() => setRegistering(true)}>Register students</Button> : undefined}
        />
        {results.error && <Alert tone="danger" className="m-4">{results.error.message}</Alert>}
        <DataTable
          caption="Registered students"
          columns={columns}
          rows={results.data}
          loading={results.loading}
          rowKey={(r) => r.id}
          empty={<EmptyState icon={Users} title="No students registered" body={open ? 'Register students so the lecturer can enter scores.' : undefined} />}
        />
      </Card>

      <ChangeLecturersModal open={changing} onClose={() => setChanging(false)} offering={o} onSaved={offering.reload} />
      <RegisterStudentsModal
        open={registering}
        onClose={() => setRegistering(false)}
        offeringId={o.id}
        defaultDepartmentId={o.departmentId}
        defaultLevel={o.level}
        registered={new Set((results.data ?? []).map((r) => r.studentId))}
        onAdded={reload}
      />
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove this student?"
        body={removing ? `${removing.studentName} (${removing.regNo}) will be removed from ${o.courseCode}.` : undefined}
        confirmLabel="Remove student"
        tone="danger"
        onConfirm={async () => {
          if (!removing) return;
          await remove.call({ offeringId: o.id, studentId: removing.studentId });
          reload();
        }}
      />
    </>
  );
}

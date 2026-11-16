import { useState } from 'react';
import { Plus } from 'lucide-react';
import { orderBy, where } from 'firebase/firestore';
import { COLLECTIONS, type CourseDoc, type DepartmentDoc, type ProgrammeDoc } from '@shared/models';
import { listDocs, useAction, useAsync } from '@/lib/data';
import { Alert, Badge, Button, Card, DataTable, EmptyState, Field, Input, Select, type Column } from '@/ui';
import { FormModal } from './FormModal';
import { nameOf, toOptions } from './lookups';

interface Lookups {
  departments: DepartmentDoc[] | undefined;
  programmes: ProgrammeDoc[] | undefined;
}
const CLASSIFICATIONS = [{ value: 'core', label: 'Core' }, { value: 'elective', label: 'Elective' }];

function CourseModal({ course, departmentId, departments, programmes, onClose, onDone }: Lookups & { course: CourseDoc | null; departmentId: string; onClose: () => void; onDone: () => void }) {
  const save = useAction('courses.save', { successMessage: 'Course saved.' });
  const [form, setForm] = useState({
    code: course?.code ?? '', title: course?.title ?? '', departmentId: course?.departmentId ?? departmentId, programmeId: course?.programmeId ?? '',
    level: course ? String(course.level) : '', units: course ? String(course.units) : '', classification: course?.classification ?? 'core', active: course?.active ?? true,
  });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const submit = async () => {
    await save.call({ ...form, id: course?.id ?? null, programmeId: form.programmeId || null, level: Number(form.level), units: Number(form.units) });
    onDone();
  };
  return (
    <FormModal title={course ? 'Edit course' : 'Add course'} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Code"><Input required maxLength={12} value={form.code} onChange={(event) => set({ code: event.target.value })} className="num" /></Field>
        <Field label="Classification"><Select value={form.classification} onChange={(event) => set({ classification: event.target.value as CourseDoc['classification'] })} options={CLASSIFICATIONS} /></Field>
      </div>
      <Field label="Title"><Input required value={form.title} onChange={(event) => set({ title: event.target.value })} /></Field>
      <Field label="Department"><Select required value={form.departmentId} onChange={(event) => set({ departmentId: event.target.value, programmeId: '' })} placeholder="Choose a department" options={toOptions(departments)} /></Field>
      <Field label="Programme" optional>
        <Select value={form.programmeId} onChange={(event) => set({ programmeId: event.target.value })} placeholder="All programmes" options={toOptions((programmes ?? []).filter((programme) => programme.departmentId === form.departmentId))} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Level"><Input required type="number" min={1} max={900} value={form.level} onChange={(event) => set({ level: event.target.value })} className="num" /></Field>
        <Field label="Units"><Input required type="number" min={0} max={12} value={form.units} onChange={(event) => set({ units: event.target.value })} className="num" /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={form.active} onChange={(event) => set({ active: event.target.checked })} /> Active (can be offered)
      </label>
    </FormModal>
  );
}

export function CoursesPanel({ departments, programmes }: Lookups) {
  const [departmentId, setDepartmentId] = useState('');
  const [editing, setEditing] = useState<CourseDoc | null | undefined>();
  const courses = useAsync(`courses:${departmentId}`, async () =>
    (await listDocs<CourseDoc>(COLLECTIONS.courses, [...(departmentId ? [where('departmentId', '==', departmentId)] : []), orderBy('code')], { pageSize: 200 })).items,
  );
  const columns: Column<CourseDoc>[] = [
    { key: 'code', header: 'Code', cell: (row) => <span className="num font-medium text-ink">{row.code}</span> },
    { key: 'title', header: 'Title', cell: (row) => row.title },
    { key: 'department', header: 'Department', hideBelow: 'lg', cell: (row) => nameOf(departments, row.departmentId) },
    { key: 'level', header: 'Level', align: 'right', hideBelow: 'sm', cell: (row) => row.level },
    { key: 'units', header: 'Units', align: 'right', cell: (row) => row.units },
    { key: 'kind', header: 'Type', hideBelow: 'md', cell: (row) => (row.classification === 'core' ? 'Core' : 'Elective') },
    { key: 'active', header: 'Status', hideBelow: 'sm', cell: (row) => <Badge tone={row.active ? 'success' : 'neutral'}>{row.active ? 'Active' : 'Inactive'}</Badge> },
  ];
  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select aria-label="Department" className="sm:max-w-xs" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} placeholder="All departments" options={toOptions(departments)} />
        <Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setEditing(null)}>Add course</Button>
      </div>
      {courses.error && <Alert tone="danger" className="mb-4">{courses.error.message}</Alert>}
      <Card padded={false}>
        <DataTable columns={columns} rows={courses.data} loading={courses.loading} rowKey={(row) => row.id} onRowClick={setEditing} caption="Courses"
          empty={<EmptyState title="No courses" body={departmentId ? 'This department has no courses yet.' : 'Add the first course.'} />} />
      </Card>
      {editing !== undefined && <CourseModal course={editing} departmentId={departmentId} departments={departments} programmes={programmes} onClose={() => setEditing(undefined)} onDone={courses.reload} />}
    </>
  );
}

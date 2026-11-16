import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { DepartmentDoc, ProgrammeDoc } from '@shared/models';
import { useAction, type AsyncState } from '@/lib/data';
import { Alert, Button, Card, DataTable, EmptyState, Field, Input, Select, type Column } from '@/ui';
import { FormModal } from './FormModal';
import { nameOf, toOptions } from './lookups';

const addIcon = <Plus aria-hidden className="size-4" />;

function DepartmentModal({ department, onClose, onDone }: { department: DepartmentDoc | null; onClose: () => void; onDone: () => void }) {
  const save = useAction('departments.save', { successMessage: 'Department saved.' });
  const [name, setName] = useState(department?.name ?? '');
  const [code, setCode] = useState(department?.code ?? '');
  const submit = async () => {
    await save.call({ id: department?.id ?? null, name, code });
    onDone();
  };
  return (
    <FormModal title={department ? 'Edit department' : 'Add department'} onClose={onClose} onSubmit={submit}>
      <Field label="Name"><Input required value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label="Code" hint="Short and unique, for example CSC."><Input required maxLength={12} value={code} onChange={(event) => setCode(event.target.value)} className="num" /></Field>
    </FormModal>
  );
}

export function DepartmentsPanel({ departments }: { departments: AsyncState<DepartmentDoc[]> }) {
  const [editing, setEditing] = useState<DepartmentDoc | null | undefined>();
  const columns: Column<DepartmentDoc>[] = [
    { key: 'name', header: 'Department', cell: (row) => <span className="font-medium text-ink">{row.name}</span> },
    { key: 'code', header: 'Code', cell: (row) => <span className="num">{row.code}</span> },
  ];
  return (
    <>
      <div className="mb-4 flex justify-end"><Button leftIcon={addIcon} onClick={() => setEditing(null)}>Add department</Button></div>
      {departments.error && <Alert tone="danger" className="mb-4">{departments.error.message}</Alert>}
      <Card padded={false}>
        <DataTable columns={columns} rows={departments.data} loading={departments.loading && !departments.data} rowKey={(row) => row.id} onRowClick={setEditing} caption="Departments"
          empty={<EmptyState title="No departments yet" body="Add a department before programmes and courses." />} />
      </Card>
      {editing !== undefined && <DepartmentModal department={editing} onClose={() => setEditing(undefined)} onDone={departments.reload} />}
    </>
  );
}

function ProgrammeModal({ programme, departments, onClose, onDone }: { programme: ProgrammeDoc | null; departments: DepartmentDoc[] | undefined; onClose: () => void; onDone: () => void }) {
  const save = useAction('programmes.save', { successMessage: 'Programme saved.' });
  const [form, setForm] = useState({
    name: programme?.name ?? '', code: programme?.code ?? '', departmentId: programme?.departmentId ?? '', type: programme?.type ?? '', levels: programme?.levels.join(', ') ?? '',
  });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const submit = async () => {
    const levels = form.levels.split(/[\s,]+/).filter(Boolean).map(Number);
    if (levels.length === 0 || levels.some((level) => !Number.isInteger(level))) throw new Error('Enter the levels as whole numbers separated by commas.');
    await save.call({ id: programme?.id ?? null, name: form.name, code: form.code, departmentId: form.departmentId, type: form.type, levels });
    onDone();
  };
  return (
    <FormModal title={programme ? 'Edit programme' : 'Add programme'} onClose={onClose} onSubmit={submit}>
      <Field label="Name"><Input required value={form.name} onChange={(event) => set({ name: event.target.value })} /></Field>
      <Field label="Code"><Input required maxLength={12} value={form.code} onChange={(event) => set({ code: event.target.value })} className="num" /></Field>
      <Field label="Department"><Select required value={form.departmentId} onChange={(event) => set({ departmentId: event.target.value })} placeholder="Choose a department" options={toOptions(departments)} /></Field>
      <Field label="Type" hint="For example B.Sc. or HND."><Input required maxLength={60} value={form.type} onChange={(event) => set({ type: event.target.value })} /></Field>
      <Field label="Levels" hint="Separated by commas, for example 100, 200, 300, 400."><Input required value={form.levels} onChange={(event) => set({ levels: event.target.value })} className="num" /></Field>
    </FormModal>
  );
}

export function ProgrammesPanel({ programmes, departments }: { programmes: AsyncState<ProgrammeDoc[]>; departments: DepartmentDoc[] | undefined }) {
  const [editing, setEditing] = useState<ProgrammeDoc | null | undefined>();
  const columns: Column<ProgrammeDoc>[] = [
    { key: 'name', header: 'Programme', cell: (row) => <span className="font-medium text-ink">{row.name}</span> },
    { key: 'code', header: 'Code', cell: (row) => <span className="num">{row.code}</span> },
    { key: 'department', header: 'Department', hideBelow: 'sm', cell: (row) => nameOf(departments, row.departmentId) },
    { key: 'type', header: 'Type', hideBelow: 'md', cell: (row) => row.type },
    { key: 'levels', header: 'Levels', hideBelow: 'md', cell: (row) => <span className="num">{row.levels.join(', ')}</span> },
  ];
  return (
    <>
      <div className="mb-4 flex justify-end"><Button leftIcon={addIcon} onClick={() => setEditing(null)}>Add programme</Button></div>
      {programmes.error && <Alert tone="danger" className="mb-4">{programmes.error.message}</Alert>}
      <Card padded={false}>
        <DataTable columns={columns} rows={programmes.data} loading={programmes.loading && !programmes.data} rowKey={(row) => row.id} onRowClick={setEditing} caption="Programmes"
          empty={<EmptyState title="No programmes yet" />} />
      </Card>
      {editing !== undefined && <ProgrammeModal programme={editing} departments={departments} onClose={() => setEditing(undefined)} onDone={programmes.reload} />}
    </>
  );
}

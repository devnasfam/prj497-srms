import { useState } from 'react';
import { ENROLLMENT_STATUSES, type DepartmentDoc, type EnrollmentStatus, type ProgrammeDoc, type SessionDoc, type StudentDoc } from '@shared/models';
import { useAction } from '@/lib/data';
import { Field, Input, Select } from '@/ui';
import { FormModal } from './FormModal';
import { titleCase, toOptions } from './lookups';

interface Lookups {
  departments: DepartmentDoc[] | undefined;
  programmes: ProgrammeDoc[] | undefined;
}

/** Department, programme and level: the three fields both student forms share. */
function Placement({ value, onChange, departments, programmes }: Lookups & {
  value: { departmentId: string; programmeId: string; level: string };
  onChange: (patch: Partial<{ departmentId: string; programmeId: string; level: string }>) => void;
}) {
  const inDepartment = (programmes ?? []).filter((programme) => programme.departmentId === value.departmentId);
  const levels = inDepartment.find((programme) => programme.id === value.programmeId)?.levels ?? [];
  return (
    <>
      <Field label="Department">
        <Select required value={value.departmentId} onChange={(event) => onChange({ departmentId: event.target.value, programmeId: '' })} placeholder="Choose a department" options={toOptions(departments)} />
      </Field>
      <Field label="Programme">
        <Select required value={value.programmeId} onChange={(event) => onChange({ programmeId: event.target.value })} placeholder="Choose a programme" options={toOptions(inDepartment)} />
      </Field>
      <Field label="Level">
        {levels.length > 0
          ? <Select required value={value.level} onChange={(event) => onChange({ level: event.target.value })} placeholder="Choose a level" options={levels.map((level) => ({ value: String(level), label: String(level) }))} />
          : <Input required type="number" min={1} max={900} value={value.level} onChange={(event) => onChange({ level: event.target.value })} className="num" />}
      </Field>
    </>
  );
}

export function RegisterStudentModal({ departments, programmes, sessions, onClose, onDone }: Lookups & {
  sessions: SessionDoc[] | undefined;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const create = useAction('students.create', { successMessage: 'Student registered.' });
  const [form, setForm] = useState({ regNo: '', fullName: '', email: '', departmentId: '', programmeId: '', level: '', admissionSessionId: '' });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const submit = async () => {
    const { id } = await create.call({ ...form, level: Number(form.level), admissionSessionId: form.admissionSessionId || null });
    onDone(id);
  };

  return (
    <FormModal title="Register student" description="An account is created with the record. Send the setup link from the student's page." submitLabel="Register" onClose={onClose} onSubmit={submit}>
      <Field label="Registration number"><Input required value={form.regNo} onChange={(event) => set({ regNo: event.target.value })} className="num" /></Field>
      <Field label="Full name"><Input required value={form.fullName} onChange={(event) => set({ fullName: event.target.value })} /></Field>
      <Field label="Email"><Input required type="email" value={form.email} onChange={(event) => set({ email: event.target.value })} /></Field>
      <Placement value={form} onChange={set} departments={departments} programmes={programmes} />
      <Field label="Admission session" optional>
        <Select value={form.admissionSessionId} onChange={(event) => set({ admissionSessionId: event.target.value })} placeholder="Not set" options={toOptions(sessions)} />
      </Field>
    </FormModal>
  );
}

export function EditStudentModal({ student, departments, programmes, onClose, onDone }: Lookups & { student: StudentDoc; onClose: () => void; onDone: () => void }) {
  const update = useAction('students.update', { successMessage: 'Student updated.' });
  const [form, setForm] = useState({
    fullName: student.fullName, departmentId: student.departmentId, programmeId: student.programmeId, level: String(student.level), status: student.status as EnrollmentStatus,
  });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const submit = async () => {
    await update.call({ id: student.id, ...form, level: Number(form.level) });
    onDone();
  };

  return (
    <FormModal title="Edit student" description={student.regNo} onClose={onClose} onSubmit={submit}>
      <Field label="Full name"><Input required value={form.fullName} onChange={(event) => set({ fullName: event.target.value })} /></Field>
      <Placement value={form} onChange={set} departments={departments} programmes={programmes} />
      <Field label="Enrolment status">
        <Select value={form.status} onChange={(event) => set({ status: event.target.value as EnrollmentStatus })} options={ENROLLMENT_STATUSES.map((value) => ({ value, label: titleCase(value) }))} />
      </Field>
    </FormModal>
  );
}

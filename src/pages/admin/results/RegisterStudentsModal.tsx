import { useState } from 'react';
import { orderBy, where, type QueryConstraint } from 'firebase/firestore';
import { COLLECTIONS, MAX_CLASS_SIZE, type ProgrammeDoc, type StudentDoc } from '@shared/models';
import { listDocs, useAction, useAsync } from '@/lib/data';
import { Alert, Button, EmptyState, Field, Input, Modal, Select, Skeleton } from '@/ui';
import { LIST_LIMIT, useDepartments } from './data';

interface Props {
  open: boolean;
  onClose: () => void;
  offeringId: string;
  defaultDepartmentId: string;
  defaultLevel: number;
  registered: Set<string>;
  onAdded: () => void;
}

export function RegisterStudentsModal({ open, onClose, ...rest }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Register students" description="Filter the student list, tick the students, then register them." size="lg">
      <RegisterForm onClose={onClose} {...rest} />
    </Modal>
  );
}

function RegisterForm({ onClose, offeringId, defaultDepartmentId, defaultLevel, registered, onAdded }: Omit<Props, 'open'>) {
  const departments = useDepartments();
  const programmes = useAsync('admin:programmes', async () => {
    const page = await listDocs<ProgrammeDoc>(COLLECTIONS.programmes, [orderBy('name')], { pageSize: LIST_LIMIT });
    return page.items;
  });
  const [departmentId, setDepartmentId] = useState(defaultDepartmentId);
  const [programmeId, setProgrammeId] = useState('');
  const [level, setLevel] = useState(String(defaultLevel));
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const add = useAction('registrations.add', { successMessage: 'Students registered.' });
  const levelNumber = level.trim() === '' ? null : Number(level);

  // One equality filter goes to Firestore (each has an index with nameLower); the rest is filtered here.
  const students = useAsync(`admin:register:${departmentId}:${programmeId}:${level}`, async () => {
    const filter: QueryConstraint[] = programmeId
      ? [where('programmeId', '==', programmeId)]
      : departmentId
        ? [where('departmentId', '==', departmentId)]
        : levelNumber !== null
          ? [where('level', '==', levelNumber)]
          : [];
    const page = await listDocs<StudentDoc>(COLLECTIONS.students, [...filter, orderBy('nameLower')], { pageSize: LIST_LIMIT });
    return page.items.filter(
      (s) => s.status === 'active' && (!departmentId || s.departmentId === departmentId) && (levelNumber === null || s.level === levelNumber),
    );
  });

  const available = (students.data ?? []).filter((s) => !registered.has(s.id));
  const room = MAX_CLASS_SIZE - registered.size;
  const toggle = (id: string) => setPicked((now) => (now.includes(id) ? now.filter((v) => v !== id) : [...now, id]));
  const chosen = picked.filter((id) => available.some((s) => s.id === id));

  const submit = async () => {
    setError(null);
    try {
      await add.call({ offeringId, studentIds: chosen });
      onClose();
      onAdded();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not register the students.');
    }
  };

  return (
    <div className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {students.error && <Alert tone="danger">{students.error.message}</Alert>}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Department">
          <Select
            value={departmentId}
            onChange={(e) => { setDepartmentId(e.target.value); setProgrammeId(''); }}
            placeholder="All departments"
            options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
          />
        </Field>
        <Field label="Programme">
          <Select
            value={programmeId}
            onChange={(e) => setProgrammeId(e.target.value)}
            placeholder="All programmes"
            options={(programmes.data ?? []).filter((p) => !departmentId || p.departmentId === departmentId).map((p) => ({ value: p.id, label: p.name }))}
          />
        </Field>
        <Field label="Level" optional>
          <Input type="number" inputMode="numeric" value={level} onChange={(e) => setLevel(e.target.value)} />
        </Field>
      </div>
      {students.loading ? (
        <Skeleton className="h-40 w-full" />
      ) : available.length === 0 ? (
        <EmptyState title="No students to add" body="No active student matches this filter, or they are all registered already." />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="num text-ink-muted">{chosen.length} of {available.length} chosen</span>
            <Button variant="ghost" size="sm" onClick={() => setPicked(chosen.length === available.length ? [] : available.slice(0, room).map((s) => s.id))}>
              {chosen.length === available.length ? 'Clear all' : 'Select all'}
            </Button>
          </div>
          <div className="max-h-64 overflow-y-auto rounded-md border border-line">
            {available.map((student) => (
              <label key={student.id} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line px-3 py-2 text-sm last:border-b-0 hover:bg-paper-deep">
                <input type="checkbox" checked={picked.includes(student.id)} onChange={() => toggle(student.id)} />
                <span className="num w-32 shrink-0 text-ink-soft">{student.regNo}</span>
                <span className="min-w-0 flex-1 truncate text-ink">{student.fullName}</span>
                <span className="num text-xs text-ink-muted">{student.level}</span>
              </label>
            ))}
          </div>
        </>
      )}
      {chosen.length > room && <Alert tone="warning">A class holds at most {MAX_CLASS_SIZE} students. Choose {room} or fewer.</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={add.pending} disabled={chosen.length === 0 || chosen.length > room}>
          Register {chosen.length > 0 ? chosen.length : ''} students
        </Button>
      </div>
    </div>
  );
}

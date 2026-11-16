import { useState } from 'react';
import { orderBy } from 'firebase/firestore';
import { TOTAL_MARKS } from '@shared/grading';
import { COLLECTIONS, type CourseDoc, type SemesterDoc } from '@shared/models';
import { listDocs, useAction, useAsync } from '@/lib/data';
import { Alert, Button, Field, Input, Modal, Select } from '@/ui';
import { LecturerPicker } from './LecturerPicker';
import { LIST_LIMIT, semesterOptions, useLecturers } from './data';

interface Props {
  open: boolean;
  onClose: () => void;
  semesters: SemesterDoc[] | undefined;
  defaultSemesterId: string;
  onCreated: (id: string) => void;
}

export function CreateOfferingModal({ open, onClose, semesters, defaultSemesterId, onCreated }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Create offering" description="Offer a course in a semester and assign its lecturers." size="md">
      <CreateForm onClose={onClose} semesters={semesters} defaultSemesterId={defaultSemesterId} onCreated={onCreated} />
    </Modal>
  );
}

function CreateForm({ onClose, semesters, defaultSemesterId, onCreated }: Omit<Props, 'open'>) {
  const courses = useAsync('admin:courses:active', async () => {
    const page = await listDocs<CourseDoc>(COLLECTIONS.courses, [orderBy('code')], { pageSize: LIST_LIMIT });
    return page.items.filter((c) => c.active);
  });
  const lecturers = useLecturers();
  const create = useAction('offerings.create', { successMessage: 'Offering created.' });
  const [courseId, setCourseId] = useState('');
  const [semesterId, setSemesterId] = useState(defaultSemesterId);
  const [lecturerUids, setLecturerUids] = useState<string[]>([]);
  const [custom, setCustom] = useState(false);
  const [caMax, setCaMax] = useState('');
  const [error, setError] = useState<string | null>(null);

  const ca = Number(caMax);
  const caValid = caMax.trim() !== '' && Number.isInteger(ca) && ca >= 0 && ca <= TOTAL_MARKS;
  const ready = courseId && semesterId && lecturerUids.length > 0 && (!custom || caValid);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      const result = await create.call({
        courseId, semesterId, lecturerUids,
        assessmentPolicy: custom ? { caMax: ca, examMax: TOTAL_MARKS - ca } : null,
      });
      onClose();
      onCreated(result.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the offering.');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {(courses.error ?? lecturers.error) && <Alert tone="danger">{(courses.error ?? lecturers.error)?.message}</Alert>}
      <Field label="Course">
        <Select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          placeholder={courses.loading ? 'Loading courses' : 'Choose a course'}
          options={(courses.data ?? []).map((c) => ({ value: c.id, label: `${c.code} ${c.title}` }))}
        />
      </Field>
      <Field label="Semester">
        <Select value={semesterId} onChange={(e) => setSemesterId(e.target.value)} placeholder="Choose a semester" options={semesterOptions(semesters)} />
      </Field>
      <LecturerPicker lecturers={lecturers.data} value={lecturerUids} onChange={setLecturerUids} />
      <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
        <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />
        Use a custom CA and exam split for this offering
      </label>
      {custom && (
        <Field label="CA maximum" hint={caValid ? `Exam maximum will be ${TOTAL_MARKS - ca}.` : `A whole number from 0 to ${TOTAL_MARKS}.`}>
          <Input type="number" inputMode="numeric" min={0} max={TOTAL_MARKS} step={1} value={caMax} onChange={(e) => setCaMax(e.target.value)} />
        </Field>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={create.pending} disabled={!ready}>Create offering</Button>
      </div>
    </form>
  );
}

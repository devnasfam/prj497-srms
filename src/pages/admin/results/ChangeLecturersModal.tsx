import { useState } from 'react';
import type { OfferingDoc } from '@shared/models';
import { useAction } from '@/lib/data';
import { Alert, Button, Modal } from '@/ui';
import { LecturerPicker } from './LecturerPicker';
import { useLecturers } from './data';

interface Props {
  open: boolean;
  onClose: () => void;
  offering: OfferingDoc;
  onSaved: () => void;
}

export function ChangeLecturersModal({ open, onClose, offering, onSaved }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Change lecturers" description={`${offering.courseCode} ${offering.courseTitle}`} size="md">
      <LecturersForm onClose={onClose} offering={offering} onSaved={onSaved} />
    </Modal>
  );
}

function LecturersForm({ onClose, offering, onSaved }: Omit<Props, 'open'>) {
  const lecturers = useLecturers();
  const assign = useAction('offerings.assignLecturers', { successMessage: 'Lecturers updated.' });
  const [uids, setUids] = useState<string[]>(offering.lecturerUids);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    try {
      await assign.call({ offeringId: offering.id, lecturerUids: uids });
      onClose();
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update the lecturers.');
    }
  };

  return (
    <div className="space-y-4">
      {(error ?? lecturers.error?.message) && <Alert tone="danger">{error ?? lecturers.error?.message}</Alert>}
      <LecturerPicker lecturers={lecturers.data} value={uids} onChange={setUids} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save} loading={assign.pending} disabled={uids.length === 0}>Save lecturers</Button>
      </div>
    </div>
  );
}

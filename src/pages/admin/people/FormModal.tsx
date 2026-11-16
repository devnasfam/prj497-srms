import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Modal } from '@/ui';

export interface FormModalProps {
  title: string;
  description?: ReactNode;
  submitLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  onClose: () => void;
  /** Throw to show the message inside the modal; resolve to close it. */
  onSubmit: () => Promise<unknown>;
  children: ReactNode;
}

/** A modal form. Render it only while it is open, so its fields start fresh each time. */
export function FormModal({ title, description, submitLabel = 'Save', size, onClose, onSubmit, children }: FormModalProps) {
  const formId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    try {
      await onSubmit();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
      setPending(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={description}
      size={size}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form={formId} loading={pending}>{submitLabel}</Button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void submit(event)} className="grid gap-4">
        {error && <Alert tone="danger">{error}</Alert>}
        {children}
      </form>
    </Modal>
  );
}

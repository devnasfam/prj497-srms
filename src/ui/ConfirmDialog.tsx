import { useState, type ReactNode } from 'react';
import { Alert } from './Alert';
import { Button } from './Button';
import { Field } from './Field';
import { Modal } from './Modal';
import { Textarea } from './controls';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  /** Show a reason box. `required` blocks confirming until it has `minLength` characters. */
  reason?: { label: string; required?: boolean; minLength?: number };
  /**
   * Receives the trimmed reason ('' when there is no reason box). The dialog
   * closes when this resolves; if it throws, the message is shown and it stays open.
   */
  onConfirm: (reason: string) => Promise<unknown> | void;
}

export function ConfirmDialog({ open, onClose, title, body, confirmLabel = 'Confirm', tone = 'primary', reason, onConfirm }: ConfirmDialogProps) {
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Every way out goes through here, so the next opening starts clean. */
  const close = () => {
    setText('');
    setError(null);
    onClose();
  };

  const trimmed = text.trim();
  const blocked = Boolean(reason?.required) && trimmed.length < (reason?.minLength ?? 1);

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      await onConfirm(trimmed);
      close();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={pending}>Cancel</Button>
          <Button variant={tone} onClick={confirm} loading={pending} disabled={blocked}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {body && <div className="text-sm text-ink-soft">{body}</div>}
        {reason && (
          <Field label={reason.label} optional={!reason.required}>
            <Textarea value={text} onChange={(event) => setText(event.target.value)} rows={3} maxLength={1000} />
          </Field>
        )}
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </Modal>
  );
}

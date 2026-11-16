import { useState } from 'react';
import { REMARKS, REMARK_LABEL, type Remark } from '@shared/grading';
import type { OfferingDoc, ResultDoc } from '@shared/models';
import { useAction } from '@/lib/data';
import { EMPTY, formatScore } from '@/lib/format';
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@/ui';
import { parseEntry, previewEntry, toEntry } from './scores';

const REMARK_OPTIONS = REMARKS.map((value) => ({ value, label: REMARK_LABEL[value] }));
const MIN_REASON = 10;

interface Props {
  offering: OfferingDoc;
  result: ResultDoc;
  onClose: () => void;
}

/** Asks the examination officer to change one published result. Mount it with a key per result. */
export function CorrectionModal({ offering, result, onClose }: Props) {
  const request = useAction('corrections.request', { successMessage: 'Correction requested.' });
  const [entry, setEntry] = useState(() => toEntry(result));
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { preview, state } = previewEntry(entry, offering);
  const parsed = parseEntry(entry);
  const unchanged = parsed.ca === result.ca && parsed.exam === result.exam && parsed.remark === result.remark;
  const ready = state === 'complete' && !unchanged && reason.trim().length >= MIN_REASON;

  const send = async () => {
    setError(null);
    try {
      await request.call({ resultId: result.id, ...parsed, reason: reason.trim() });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The request could not be sent.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Request correction"
      description={`${result.studentName} (${result.regNo}), ${offering.courseCode}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={send} loading={request.pending} disabled={!ready}>Send request</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <p className="text-sm text-ink-muted">
          Current: CA <span className="num">{formatScore(result.ca)}</span>, Exam <span className="num">{formatScore(result.exam)}</span>, Total{' '}
          <span className="num">{formatScore(result.total)}</span>, Grade {result.grade ?? EMPTY}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`New CA (max ${offering.assessmentPolicy.caMax})`}>
            <Input className="num" inputMode="numeric" value={entry.ca} onChange={(e) => setEntry({ ...entry, ca: e.target.value })} />
          </Field>
          <Field label={`New exam (max ${offering.assessmentPolicy.examMax})`}>
            <Input className="num" inputMode="numeric" value={entry.exam} onChange={(e) => setEntry({ ...entry, exam: e.target.value })} />
          </Field>
        </div>
        <Field label="Remark">
          <Select options={REMARK_OPTIONS} value={entry.remark} onChange={(e) => setEntry({ ...entry, remark: e.target.value as Remark })} />
        </Field>
        {preview.errors.length > 0 ? (
          <Alert tone="danger">{preview.errors.join(' ')}</Alert>
        ) : (
          <p className="text-sm text-ink">
            Preview: Total <span className="num">{formatScore(preview.total)}</span>, Grade {preview.grade ?? EMPTY}
          </p>
        )}
        <Field label="Reason" hint={`At least ${MIN_REASON} characters. The examination officer reads this.`}>
          <Textarea rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

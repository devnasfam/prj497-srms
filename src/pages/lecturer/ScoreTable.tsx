import type { KeyboardEvent } from 'react';
import { REMARKS, REMARK_LABEL, type Remark } from '@shared/grading';
import type { OfferingDoc, ResultDoc } from '@shared/models';
import { Button, Input, Select, cx } from '@/ui';
import { EMPTY, formatScore } from '@/lib/format';
import { remarkText } from './data';
import type { Entry, ScoreRow } from './scores';

const REMARK_OPTIONS = REMARKS.map((value) => ({ value, label: REMARK_LABEL[value] }));
const TH = 'px-3 py-2.5 font-medium';
const TD = 'px-3 py-2';

/** Enter and ArrowDown move to the same column in the next row; ArrowUp to the previous. */
function moveFocus(event: KeyboardEvent<HTMLInputElement>, column: string, index: number) {
  const step = event.key === 'Enter' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const next = document.querySelector<HTMLInputElement>(`[data-cell="${column}-${index + step}"]`);
  next?.focus();
  next?.select();
}

interface Props {
  offering: OfferingDoc;
  rows: ScoreRow[];
  editable: boolean;
  onChange: (studentId: string, entry: Entry) => void;
  /** Present only for a published sheet. */
  onRequestCorrection?: (result: ResultDoc) => void;
}

export function ScoreTable({ offering, rows, editable, onChange, onRequestCorrection }: Props) {
  const { caMax, examMax } = offering.assessmentPolicy;

  const markCell = (row: ScoreRow, index: number, column: 'ca' | 'exam', label: string) => {
    const text = row.entry[column];
    const error = row.preview.errors.find((e) => e.startsWith(label)) ?? (row.entry.remark !== 'none' && text ? row.preview.errors[0] : undefined);
    const missing = !error && row.entry.remark === 'none' && text.trim() === '';
    return (
      <Input
        aria-label={`${label} for ${row.result.studentName}`}
        aria-invalid={error ? true : undefined}
        title={error}
        inputMode="numeric"
        autoComplete="off"
        data-cell={`${column}-${index}`}
        className={cx('num w-20 text-right', error && 'bg-danger-soft', missing && 'border-warning bg-warning-soft')}
        value={text}
        onChange={(e) => onChange(row.result.studentId, { ...row.entry, [column]: e.target.value })}
        onKeyDown={(e) => moveFocus(e, column, index)}
      />
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-sm">
        <caption className="sr-only">Scores for {offering.courseCode}</caption>
        <thead>
          <tr className="border-b border-line bg-paper text-left text-xs tracking-wide text-ink-muted uppercase">
            <th scope="col" className={TH}>Student</th>
            <th scope="col" className={TH}>Reg No</th>
            <th scope="col" className={cx(TH, 'text-right')}>CA (<span className="num">{caMax}</span>)</th>
            <th scope="col" className={cx(TH, 'text-right')}>Exam (<span className="num">{examMax}</span>)</th>
            <th scope="col" className={TH}>Remark</th>
            <th scope="col" className={cx(TH, 'text-right')}>Total</th>
            <th scope="col" className={cx(TH, 'text-center')}>Grade</th>
            {editable && <th scope="col" className={TH}>Check</th>}
            {onRequestCorrection && <th scope="col" className={cx(TH, 'print:hidden')}><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, index) => {
            const { result } = row;
            return (
              <tr key={result.id} className="text-ink">
                <td className={TD}>{result.studentName}</td>
                <td className={cx(TD, 'num')}>{result.regNo}</td>
                {editable ? (
                  <>
                    <td className={cx(TD, 'text-right')}>{markCell(row, index, 'ca', 'CA')}</td>
                    <td className={cx(TD, 'text-right')}>{markCell(row, index, 'exam', 'Exam')}</td>
                    <td className={TD}>
                      <Select
                        aria-label={`Remark for ${result.studentName}`}
                        className="min-w-36"
                        options={REMARK_OPTIONS}
                        value={row.entry.remark}
                        onChange={(e) => onChange(result.studentId, { ...row.entry, remark: e.target.value as Remark })}
                      />
                    </td>
                    <td className={cx(TD, 'num text-right')}>{formatScore(row.preview.total)}</td>
                    <td className={cx(TD, 'text-center')}>{row.preview.grade ?? EMPTY}</td>
                    <td className={cx(TD, 'max-w-56 text-xs whitespace-normal', row.state === 'invalid' ? 'text-danger' : row.state === 'missing' ? 'text-warning-ink' : 'text-ink-muted')}>
                      {row.state === 'invalid' ? row.preview.errors.join(' ') : row.state === 'missing' ? 'Score missing' : row.changed ? 'Not saved' : 'Saved'}
                    </td>
                  </>
                ) : (
                  <>
                    <td className={cx(TD, 'num text-right')}>{formatScore(result.ca)}</td>
                    <td className={cx(TD, 'num text-right')}>{formatScore(result.exam)}</td>
                    <td className={TD}>{remarkText(result.remark)}</td>
                    <td className={cx(TD, 'num text-right')}>{formatScore(result.total)}</td>
                    <td className={cx(TD, 'text-center')}>{result.grade ?? EMPTY}</td>
                  </>
                )}
                {onRequestCorrection && (
                  <td className={cx(TD, 'text-right print:hidden')}>
                    <Button size="sm" variant="ghost" onClick={() => onRequestCorrection(result)}>Request correction</Button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

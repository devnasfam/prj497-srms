import type { KeyboardEvent } from 'react';
import { REMARKS, REMARK_LABEL, type Remark } from '@shared/grading';
import type { OfferingDoc, ResultDoc } from '@shared/models';
import { Button, Input, Select, cx } from '@/ui';
import { EMPTY, formatScore } from '@/lib/format';
import { remarkText } from './data';
import type { Entry, ScoreRow } from './scores';

const REMARK_OPTIONS = REMARKS.map((value) => ({ value, label: REMARK_LABEL[value] }));
const TH = 'h-10 px-3 font-medium whitespace-nowrap';
const TD = 'px-3 py-2';
const FIGURE = 'num w-16 text-right';

/** The row's state, shown as a rule on its leading edge and as words in the last column. */
const EDGE: Record<ScoreRow['state'], string> = {
  complete: 'border-l-transparent',
  missing: 'border-l-warning',
  invalid: 'border-l-danger',
};

/** Enter and ArrowDown move to the same column in the next row; ArrowUp to the previous. */
function moveFocus(event: KeyboardEvent<HTMLInputElement>, column: string, index: number) {
  const step = event.key === 'Enter' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const next = document.querySelector<HTMLInputElement>(`[data-cell="${column}-${index + step}"]`);
  next?.focus();
  next?.select();
}

function checkText(row: ScoreRow) {
  if (row.state === 'invalid') return row.preview.errors.join(' ');
  if (row.state === 'missing') return 'Score missing';
  return row.changed ? 'Not saved' : 'Saved';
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
      <div className="ml-auto w-18">
        <Input
          aria-label={`${label} for ${row.result.studentName}`}
          aria-invalid={error ? true : undefined}
          title={error}
          inputMode="numeric"
          autoComplete="off"
          data-cell={`${column}-${index}`}
          className={cx('num text-right font-medium', error && 'bg-danger-soft text-danger-ink', missing && 'border-dashed border-warning bg-warning-soft/40')}
          value={text}
          onChange={(e) => onChange(row.result.studentId, { ...row.entry, [column]: e.target.value })}
          onKeyDown={(e) => moveFocus(e, column, index)}
        />
      </div>
    );
  };

  const maxHeader = (label: string, max: number) => (
    <th scope="col" className={cx(TH, 'text-right')}>
      {label} <span className="num font-normal">/ {max}</span>
    </th>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-sm">
        <caption className="sr-only">Scores for {offering.courseCode}</caption>
        <thead>
          <tr className="border-b border-line-strong text-left text-xs text-ink-muted">
            <th scope="col" className={cx(TH, 'w-12 border-l-2 border-l-transparent pl-5')}><span className="sr-only">Row</span></th>
            <th scope="col" className={TH}>Reg No</th>
            <th scope="col" className={TH}>Student</th>
            {maxHeader('CA', caMax)}
            {maxHeader('Exam', examMax)}
            <th scope="col" className={cx(TH, 'text-right')}>Total</th>
            <th scope="col" className={cx(TH, 'text-center')}>Grade</th>
            <th scope="col" className={TH}>Remark</th>
            {editable && <th scope="col" className={TH}>Check</th>}
            {onRequestCorrection && <th scope="col" className={cx(TH, 'print:hidden')}><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, index) => {
            const { result } = row;
            return (
              <tr key={result.id} className="h-13 text-ink transition-colors focus-within:bg-paper">
                <td className={cx(TD, 'num border-l-2 pl-5 text-right text-xs text-ink-muted', editable ? EDGE[row.state] : 'border-l-transparent')}>{index + 1}</td>
                <td className={cx(TD, 'num whitespace-nowrap text-ink-soft')}>{result.regNo}</td>
                <td className={cx(TD, 'max-w-56 truncate font-medium')} title={result.studentName}>{result.studentName}</td>
                {editable ? (
                  <>
                    <td className={TD}>{markCell(row, index, 'ca', 'CA')}</td>
                    <td className={TD}>{markCell(row, index, 'exam', 'Exam')}</td>
                    <td className={cx(TD, FIGURE, 'font-semibold')}>{formatScore(row.preview.total)}</td>
                    <td className={cx(TD, 'w-16 text-center font-medium')}>{row.preview.grade ?? EMPTY}</td>
                    <td className={cx(TD, 'w-44')}>
                      <Select
                        aria-label={`Remark for ${result.studentName}`}
                        options={REMARK_OPTIONS}
                        value={row.entry.remark}
                        onChange={(e) => onChange(result.studentId, { ...row.entry, remark: e.target.value as Remark })}
                      />
                    </td>
                    <td
                      className={cx(
                        TD,
                        'w-56 max-w-56 text-xs whitespace-normal',
                        row.state === 'invalid' ? 'font-medium text-danger' : row.state === 'missing' ? 'font-medium text-warning-ink' : row.changed ? 'text-ink' : 'text-ink-muted',
                      )}
                    >
                      {checkText(row)}
                    </td>
                  </>
                ) : (
                  <>
                    <td className={cx(TD, FIGURE)}>{formatScore(result.ca)}</td>
                    <td className={cx(TD, FIGURE)}>{formatScore(result.exam)}</td>
                    <td className={cx(TD, FIGURE, 'font-semibold')}>{formatScore(result.total)}</td>
                    <td className={cx(TD, 'w-16 text-center font-medium')}>{result.grade ?? EMPTY}</td>
                    <td className={cx(TD, 'text-ink-soft')}>{remarkText(result.remark)}</td>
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

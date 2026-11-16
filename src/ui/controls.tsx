import type { InputHTMLAttributes, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { useFieldControl } from './field-context';
import { cx } from './cx';

/** Shared look of every text control. 16px text on mobile stops iOS zooming on focus. */
const CONTROL =
  'block w-full rounded-md border border-field bg-surface px-3 text-base text-ink transition-colors duration-150 placeholder:text-ink-muted ' +
  'hover:border-ink-muted focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary/25 ' +
  'disabled:border-line-strong disabled:bg-paper-deep disabled:text-ink-muted aria-invalid:border-danger aria-invalid:focus:outline-danger/25 sm:text-sm';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>;
}
/** Inside <Field> it needs no id. `className="num"` for marks and figures. */
export function Input({ className, ...rest }: InputProps) {
  return <input {...useFieldControl()} className={cx(CONTROL, 'min-h-11 sm:min-h-9', className)} {...rest} />;
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  ref?: Ref<HTMLTextAreaElement>;
}
export function Textarea({ className, rows = 4, ...rest }: TextareaProps) {
  return <textarea {...useFieldControl()} rows={rows} className={cx(CONTROL, 'py-2', className)} {...rest} />;
}

export interface SelectOption {
  value: string;
  label: string;
}
export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  ref?: Ref<HTMLSelectElement>;
  options: readonly SelectOption[];
  /** A first, empty-valued option, e.g. "All departments" or "Choose a programme". */
  placeholder?: string;
}
export function Select({ className, options, placeholder, ...rest }: SelectProps) {
  return (
    <div className="relative">
      <select {...useFieldControl()} className={cx(CONTROL, 'min-h-11 appearance-none pr-9 sm:min-h-9', className)} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted" />
    </div>
  );
}

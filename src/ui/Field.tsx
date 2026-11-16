import { useId, type ReactNode } from 'react';
import { FieldContext, type FieldControl } from './field-context';

export interface FieldProps {
  label: string;
  hint?: ReactNode;
  /** A validation message; also marks the control invalid. */
  error?: string;
  /** Adds "(optional)" after the label. */
  optional?: boolean;
  className?: string;
  /** One Input, Select or Textarea: it picks up the id and aria wiring by itself. */
  children: ReactNode;
}

export function Field({ label, hint, error, optional, className, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control: FieldControl = {
    id,
    'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
    'aria-invalid': error ? true : undefined,
  };

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[0.8125rem] font-medium text-ink-soft">
        {label}
        {optional && <span className="font-normal text-ink-muted"> (optional)</span>}
      </label>
      <FieldContext.Provider value={control}>{children}</FieldContext.Provider>
      {hint && <p id={hintId} className="mt-1.5 text-xs text-ink-muted">{hint}</p>}
      {error && <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

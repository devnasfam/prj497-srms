import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cx } from './cx';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** Usually the Cancel and confirm buttons. */
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl' };

/**
 * A native <dialog>: the browser traps focus, closes on Esc, returns focus
 * to the opener and makes the page behind it inert. A bottom sheet on phones.
 */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      className={cx(
        'm-0 mt-auto max-h-[90dvh] w-full max-w-none rounded-t-lg border border-line bg-surface p-0 text-ink shadow-pop backdrop:bg-navy-950/45',
        'open:flex open:animate-pop open:flex-col sm:m-auto sm:rounded-lg',
        SIZE[size],
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-semibold tracking-tight">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-m-2 grid size-11 shrink-0 place-items-center rounded-md text-ink-muted transition-colors duration-150 hover:bg-paper-deep hover:text-ink active:bg-line sm:size-9">
          <X aria-hidden className="size-4.5" />
        </button>
      </div>
      {open && children && <div className="overflow-y-auto px-5 py-4">{children}</div>}
      {footer && <div className="flex flex-col-reverse gap-2 border-t border-line bg-paper px-5 py-3 sm:flex-row sm:justify-end">{footer}</div>}
    </dialog>
  );
}

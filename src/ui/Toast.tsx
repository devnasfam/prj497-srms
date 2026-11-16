import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { ToastContext, type ToastApi } from './toast-context';
import { TONE_BORDER, type Tone } from './tones';
import { cx } from './cx';

interface ToastItem {
  id: number;
  tone: Extract<Tone, 'success' | 'danger' | 'info'>;
  message: string;
}

const ICON = { success: CircleCheck, danger: CircleAlert, info: Info };
const ICON_COLOR = { success: 'text-success', danger: 'text-danger', info: 'text-primary' };
let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const api = useMemo<ToastApi>(() => {
    const push = (tone: ToastItem['tone']) => (message: string) => {
      const id = nextId++;
      setToasts((list) => [...list.slice(-3), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), tone === 'danger' ? 8000 : 4500);
    };
    return { success: push('success'), error: push('danger'), info: push('info') };
  }, [dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2 p-4 sm:items-end print:hidden">
        {toasts.map((toast) => {
          const Icon = ICON[toast.tone];
          return (
            <div
              key={toast.id}
              role={toast.tone === 'danger' ? 'alert' : 'status'}
              className={cx('pointer-events-auto flex w-full max-w-sm animate-pop items-start gap-3 rounded-md border bg-surface px-3.5 py-3 shadow-pop', TONE_BORDER[toast.tone])}
            >
              <Icon aria-hidden className={cx('mt-0.5 size-4 shrink-0', ICON_COLOR[toast.tone])} />
              <p className="min-w-0 flex-1 text-sm text-ink">{toast.message}</p>
              <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss" className="-m-2 grid size-9 shrink-0 place-items-center rounded-sm text-ink-muted transition-colors duration-150 hover:bg-paper-deep hover:text-ink">
                <X aria-hidden className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

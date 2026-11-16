import { LoaderCircle } from 'lucide-react';
import { cx } from './cx';

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return <LoaderCircle role="status" aria-label={label} className={cx('size-4 animate-spin', className)} />;
}

/** Centered spinner for a whole page or section that is not ready. */
export function PageSpinner() {
  return (
    <div className="grid min-h-[40vh] place-items-center text-ink-muted">
      <Spinner className="size-6" />
    </div>
  );
}

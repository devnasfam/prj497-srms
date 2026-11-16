import { cx } from './cx';

/** A loading placeholder. Size it with classes: <Skeleton className="h-4 w-32" />. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-pulse rounded-sm bg-paper-deep', className)} />;
}

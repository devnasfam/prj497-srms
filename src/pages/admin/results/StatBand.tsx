import type { ReactNode } from 'react';
import { Card, Skeleton, cx } from '@/ui';

export interface StatItem {
  label: string;
  /** Already formatted (see lib/format). */
  value: ReactNode;
  hint?: ReactNode;
}

const COLUMNS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5',
  6: 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-6',
  8: 'grid-cols-2 sm:grid-cols-4',
};

/** One ledger band: a single surface, figures divided by hairlines, a small label over a large number. */
export function StatBand({ items, loading, flush, className }: { items: StatItem[]; loading?: boolean; flush?: boolean; className?: string }) {
  const grid = (
    <div className="overflow-hidden">
      <dl className={cx('-mr-px -mb-px grid', COLUMNS[items.length] ?? COLUMNS[4])}>
        {items.map((item) => (
          <div key={item.label} className="min-w-0 border-r border-b border-line px-5 py-4">
            <dt className="truncate text-sm text-ink-muted">{item.label}</dt>
            <dd className="mt-1">
              {loading
                ? <Skeleton className="h-7 w-16" />
                : <span className="num block truncate text-2xl font-semibold tracking-tight text-ink">{item.value}</span>}
              {item.hint && !loading && <span className="mt-0.5 block truncate text-xs text-ink-muted">{item.hint}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
  if (flush) return <div className={cx('rounded-md border border-line', className)}>{grid}</div>;
  return <Card padded={false} className={cx('overflow-hidden', className)}>{grid}</Card>;
}

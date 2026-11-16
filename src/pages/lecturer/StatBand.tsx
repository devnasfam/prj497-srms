import type { ReactNode } from 'react';
import { Skeleton, cx } from '@/ui';

export interface Stat {
  label: string;
  /** Already formatted (see lib/format). */
  value: ReactNode;
  hint?: ReactNode;
  /** Colours the figure only when it reports a status that needs action. */
  tone?: 'warning' | 'danger';
}

const FIGURE = { warning: 'text-warning-ink', danger: 'text-danger' };

/**
 * One ledger band: a single surface, figures divided by hairlines.
 * Shared by the lecturer and officer pages; it belongs in `@/ui` once that kit takes it.
 */
export function StatBand({ stats, loading, className }: { stats: Stat[]; loading?: boolean; className?: string }) {
  const wide = stats.length > 4;
  return (
    <dl
      className={cx(
        'grid gap-px overflow-hidden rounded-lg border border-line bg-line shadow-card',
        stats.length === 3 ? 'grid-cols-3' : 'grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none',
        wide && 'sm:grid-cols-3',
        className,
      )}
    >
      {stats.map((stat) => (
        <div key={stat.label} className="min-w-0 bg-surface px-4 py-3.5 sm:px-5">
          <dt className="truncate text-sm text-ink-muted">{stat.label}</dt>
          <dd className={cx('num mt-1 text-2xl leading-8 font-semibold tracking-tight', stat.tone ? FIGURE[stat.tone] : 'text-ink')}>
            {loading ? <Skeleton className="h-8 w-16" /> : stat.value}
          </dd>
          {stat.hint && <dd className="mt-0.5 truncate text-xs text-ink-muted">{stat.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

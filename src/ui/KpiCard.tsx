import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Skeleton } from './Skeleton';
import type { Tone } from './tones';

export interface KpiCardProps {
  label: string;
  /** Already formatted (see lib/format). */
  value: ReactNode;
  hint?: ReactNode;
  /** Accepted for compatibility; a ledger entry carries no icon. */
  icon?: LucideIcon;
  /** Accepted for compatibility; figures stay in ink so colour is left to status. */
  tone?: Tone;
  loading?: boolean;
}

/** One entry of a ledger band: a hairline rule, a small label, a large tabular figure. */
export function KpiCard({ label, value, hint, loading }: KpiCardProps) {
  return (
    <div className="min-w-0 border-l border-line-strong py-0.5 pl-4">
      <p className="truncate text-[0.8125rem] text-ink-muted">{label}</p>
      {loading ? <Skeleton className="mt-2 h-7 w-20" /> : <p className="num mt-1 text-[1.625rem] leading-8 font-semibold tracking-tight text-ink">{value}</p>}
      {hint && !loading && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

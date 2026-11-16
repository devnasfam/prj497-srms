import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card } from './Card';
import { Skeleton } from './Skeleton';
import { TONE_SOFT, type Tone } from './tones';
import { cx } from './cx';

export interface KpiCardProps {
  label: string;
  /** Already formatted (see lib/format). */
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  loading?: boolean;
}

export function KpiCard({ label, value, hint, icon: Icon, tone = 'neutral', loading }: KpiCardProps) {
  return (
    <Card className="flex items-start justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="text-sm text-ink-muted">{label}</p>
        {loading ? <Skeleton className="mt-2 h-7 w-20" /> : <p className="num mt-1 text-2xl font-semibold tracking-tight text-ink">{value}</p>}
        {hint && !loading && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      </div>
      {Icon && (
        <div className={cx('grid size-9 shrink-0 place-items-center rounded-md', TONE_SOFT[tone])}>
          <Icon aria-hidden className="size-4.5" />
        </div>
      )}
    </Card>
  );
}

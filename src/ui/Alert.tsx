import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { TONE_BORDER, TONE_SOFT, type Tone } from './tones';
import { cx } from './cx';

const ICON: Record<Tone, LucideIcon> = { neutral: Info, info: Info, success: CircleCheck, warning: TriangleAlert, danger: CircleAlert };

export interface AlertProps {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** An inline banner. Danger alerts are announced to screen readers. */
export function Alert({ tone = 'info', title, children, action, className }: AlertProps) {
  const Icon = ICON[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : undefined} className={cx('flex items-start gap-3 rounded-md border px-3.5 py-3 text-sm', TONE_SOFT[tone], TONE_BORDER[tone], className)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div>{children}</div>}
      </div>
      {action}
    </div>
  );
}

/** Shown by the dashboard shell while settings.isDemo is true. */
export function DemoBanner() {
  return (
    <p className="border-b border-line bg-paper-deep px-4 py-1 text-xs leading-5 text-ink-muted sm:px-6 lg:px-8 print:hidden">
      <span className="font-medium text-warning-ink">Demonstration data.</span> Policies shown are sample defaults, not an institution's official regulations.
    </p>
  );
}

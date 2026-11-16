import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** False for a card whose content (a table) runs to the edges. */
  padded?: boolean;
}

export function Card({ padded = true, className, ...rest }: CardProps) {
  return <div className={cx('rounded-lg border border-line bg-surface shadow-card', padded && 'p-5', className)} {...rest} />;
}

export interface CardHeaderProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** Use inside an unpadded card to give the header its own padding and rule. */
  divided?: boolean;
}

export function CardHeader({ title, description, action, divided }: CardHeaderProps) {
  return (
    <div className={cx('flex flex-wrap items-start justify-between gap-3', divided ? 'border-b border-line px-5 py-4' : 'mb-4')}>
      <div className="min-w-0">
        <h2 className="text-[0.9375rem] font-semibold tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

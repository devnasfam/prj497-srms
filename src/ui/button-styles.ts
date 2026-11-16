import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white shadow-card hover:bg-primary-hover active:bg-primary-ink',
  secondary: 'border border-line-strong bg-surface text-ink shadow-card hover:border-field hover:bg-paper active:bg-paper-deep',
  ghost: 'text-ink-soft hover:bg-paper-deep hover:text-ink active:bg-line',
  danger: 'bg-danger text-white shadow-card hover:bg-danger-hover active:bg-danger-ink',
};

/** 44px tall on touch screens, tighter from the sm breakpoint. */
const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 text-sm sm:min-h-8 sm:px-2.5',
  md: 'min-h-11 px-4 text-sm sm:min-h-9 sm:px-3.5',
  lg: 'min-h-12 px-5 text-base',
};

/** The button look, for anything that is not a <button> (see ButtonLink). */
export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) =>
  cx(
    'inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none',
    VARIANT[variant],
    SIZE[size],
    className,
  );

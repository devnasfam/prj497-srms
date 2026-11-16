export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** Soft background with readable ink: badges, alerts, icon chips. */
export const TONE_SOFT: Record<Tone, string> = {
  neutral: 'bg-neutral-soft text-ink-soft',
  info: 'bg-primary-soft text-primary-ink',
  success: 'bg-success-soft text-success-ink',
  warning: 'bg-warning-soft text-warning-ink',
  danger: 'bg-danger-soft text-danger-ink',
};

export const TONE_BORDER: Record<Tone, string> = {
  neutral: 'border-line-strong',
  info: 'border-primary/30',
  success: 'border-success/30',
  warning: 'border-warning/40',
  danger: 'border-danger/30',
};

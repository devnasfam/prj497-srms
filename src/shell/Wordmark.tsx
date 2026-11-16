import { cx } from '@/ui';

/** The product mark: a ruled ledger page with one teal entry, and the name in the display serif. */
export function Wordmark({ tone = 'paper' }: { tone?: 'paper' | 'navy' }) {
  const onNavy = tone === 'navy';
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" aria-hidden className="size-7 shrink-0">
        <rect width="32" height="32" rx="7" className={onNavy ? 'fill-navy-700' : 'fill-navy-900'} />
        <path d="M9 9h14M9 15h14M9 21h8" className="stroke-paper" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="22.5" cy="21" r="2.2" className="fill-success-soft" />
      </svg>
      <span className={cx('font-serif text-xl font-medium tracking-tight', onNavy ? 'text-white' : 'text-ink')}>Registrar</span>
    </span>
  );
}

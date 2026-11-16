import { cx } from '@/ui';

/** The product mark: a ruled sheet with a margin line and one entered mark, drawn with plain shapes. */
export function Wordmark({ tone = 'paper' }: { tone?: 'paper' | 'navy' }) {
  const onNavy = tone === 'navy';
  return (
    <span className="inline-flex items-center gap-2.5">
      <span aria-hidden className="flex size-7 shrink-0 gap-1 rounded-md bg-primary p-1.5">
        <span className="w-0.5 rounded-full bg-white/45" />
        <span className="flex flex-1 flex-col justify-between">
          <span className="h-0.5 rounded-full bg-white" />
          <span className="h-0.5 rounded-full bg-white" />
          <span className="h-0.5 w-1/2 rounded-full bg-white" />
        </span>
      </span>
      <span className={cx('text-[1.0625rem] font-semibold tracking-tight', onNavy ? 'text-white' : 'text-ink')}>Marksheet</span>
    </span>
  );
}

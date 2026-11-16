import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/ui';

export function Section({ id, eyebrow, title, intro, tone = 'paper', children }: { id?: string; eyebrow: string; title: string; intro?: string; tone?: 'paper' | 'surface'; children: ReactNode }) {
  return (
    <section id={id} className={cx('scroll-mt-16 border-t border-line py-16 sm:py-20', tone === 'surface' && 'bg-surface')}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-xs font-medium tracking-widest text-primary-ink uppercase">{eyebrow}</p>
        <h2 className="mt-2 max-w-2xl font-serif text-3xl leading-tight font-medium tracking-tight text-ink sm:text-4xl">{title}</h2>
        {intro && <p className="mt-3 max-w-2xl text-ink-muted">{intro}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/** A ledger-style entry: icon, title, one or two sentences, ruled above. */
export function Entry({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <div className="border-t border-line-strong pt-4">
      <Icon aria-hidden className="size-5 text-primary" />
      <h3 className="mt-3 font-semibold text-ink">{title}</h3>
      <p className="mt-1 text-sm text-ink-muted">{body}</p>
    </div>
  );
}

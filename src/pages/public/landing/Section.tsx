import type { ReactNode } from 'react';
import { cx } from '@/ui';

export const SHELL = 'mx-auto max-w-6xl px-5 sm:px-8';
export const H2 = 'font-serif text-3xl leading-tight font-medium tracking-tight text-ink sm:text-[2.5rem]';

/** A page band with a heading. `aside` puts the heading in a left column beside the content. */
export function Section({ id, title, intro, tone = 'paper', aside, children }: { id?: string; title: string; intro?: string; tone?: 'paper' | 'surface'; aside?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={cx('scroll-mt-16 border-t border-line py-16 sm:py-24', tone === 'surface' && 'bg-surface')}>
      <div className={cx(SHELL, aside && 'grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16')}>
        <div className={cx(!aside && 'max-w-2xl')}>
          <h2 className={H2}>{title}</h2>
          {intro && <p className="mt-4 max-w-xl text-base text-ink-muted">{intro}</p>}
        </div>
        <div className={cx(!aside && 'mt-12')}>{children}</div>
      </div>
    </section>
  );
}

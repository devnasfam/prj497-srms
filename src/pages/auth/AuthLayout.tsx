import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Wordmark } from '@/shell/Wordmark';

const POINTS = ['Scores are entered once and graded by one engine.', 'Nothing reaches a student before review and approval.', 'Every change to a record is logged with its author.'];

/** Split screen: the product statement on navy, the form on paper. */
export function AuthLayout({ title, intro, children, footer }: { title: string; intro?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-navy-900 p-12 text-on-navy lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_39px,var(--color-navy-800)_39px,var(--color-navy-800)_40px)]" />
        <Link to="/" className="relative w-fit rounded-sm focus-visible:outline-on-navy"><Wordmark tone="navy" /></Link>
        <div className="relative">
          <p className="max-w-md font-serif text-4xl leading-tight font-medium text-white">The record of every result, kept with care.</p>
          <ul className="mt-8 space-y-3 text-sm text-on-navy-muted">
            {POINTS.map((point) => (
              <li key={point} className="flex gap-3"><span aria-hidden className="mt-2 h-px w-5 shrink-0 bg-on-navy-muted" />{point}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-on-navy-muted">Student Result Management System · PRJ 497</p>
      </aside>
      <main className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="stagger mx-auto w-full max-w-sm">
          <Link to="/" className="mb-10 inline-block rounded-sm lg:hidden"><Wordmark /></Link>
          <div className="mb-6">
            <h1 className="font-serif text-3xl leading-tight font-medium tracking-tight text-ink">{title}</h1>
            {intro && <p className="mt-2 text-sm text-ink-muted">{intro}</p>}
          </div>
          <div>{children}</div>
          {footer && <div className="mt-6 text-sm text-ink-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export const authLink = 'font-medium text-primary-ink underline-offset-2 hover:underline';

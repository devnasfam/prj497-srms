import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Wordmark } from '@/shell/Wordmark';
import { ButtonLink, StatusBadge } from '@/ui';
import { AnalyticsPreview } from './landing/AnalyticsPreview';
import { FEATURES, NAV, PROCESSING, ROLES, SAFEGUARDS, STEPS } from './landing/content';
import { ProductPreview } from './landing/ProductPreview';
import { H2, Section, SHELL } from './landing/Section';

const NAV_LINK = 'hidden min-h-11 items-center rounded-md px-3 text-sm font-medium text-ink-soft transition-colors duration-150 hover:bg-paper-deep hover:text-ink active:bg-line md:inline-flex';
const FOOT_LINK = 'inline-flex min-h-11 items-center rounded-sm text-on-navy-muted transition-colors duration-150 hover:text-white active:text-on-navy focus-visible:outline-on-navy';

export default function Landing() {
  return (
    <div id="top">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
        <nav aria-label="Site" className={`${SHELL} flex h-16 items-center gap-1`}>
          <a href="#top" aria-label="Marksheet home" className="mr-auto inline-flex min-h-11 items-center rounded-sm md:mr-8"><Wordmark /></a>
          {NAV.map((item) => <a key={item.href} href={item.href} className={NAV_LINK}>{item.label}</a>)}
          <span className="md:ml-auto" />
          <ButtonLink to="/sign-in" variant="ghost" size="sm">Sign in</ButtonLink>
          <ButtonLink to="/get-started" size="sm">Get started</ButtonLink>
        </nav>
      </header>

      <main>
        <section className={`${SHELL} grid grid-cols-[minmax(0,1fr)] items-center gap-12 py-12 sm:py-16 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16`}>
          <div className="stagger min-w-0">
            <p className="text-xs font-medium tracking-widest text-primary-ink uppercase">Result management for higher education</p>
            <h1 className="mt-4 font-serif text-[2.75rem] leading-[1.04] font-medium tracking-tight text-ink sm:text-6xl">Every mark, accounted for.</h1>
            <p className="mt-5 max-w-md text-lg text-ink-soft">Marksheet takes results from a lecturer’s score sheet through review, approval and publication, for universities, polytechnics and colleges.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/get-started" size="lg">Get started <ArrowRight aria-hidden className="size-4" /></ButtonLink>
              <ButtonLink to="/sign-in" size="lg" variant="secondary">Sign in</ButtonLink>
            </div>
          </div>
          <div className="min-w-0 animate-reveal [animation-delay:200ms]"><ProductPreview /></div>
        </section>

        <Section id="features" tone="surface" title="The whole results office, in one system." intro="Records, entry, review, publication and corrections share one set of rules, so nothing is retyped between them.">
          <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((item, index) => (
              <div key={item.title} className="border-t border-line-strong pt-5">
                <p className="num text-sm text-ink-muted">{String(index + 1).padStart(2, '0')}</p>
                <h3 className="mt-2 text-lg font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-ink-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="how-it-works" title="From entry to publication, in one direction." intro="Each step belongs to one role, and the batch carries its status the whole way.">
          <ol className="grid lg:grid-cols-5">
            {STEPS.map((step, index) => (
              <li key={step.title} className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 pb-8 last:pb-0 lg:block lg:pr-6 lg:pb-0">
                <span aria-hidden className="absolute top-10 bottom-0 left-5 w-px bg-line-strong lg:top-5 lg:right-0 lg:bottom-auto lg:left-10 lg:h-px lg:w-auto" />
                <span className="num relative flex size-10 items-center justify-center rounded-full border border-line-strong bg-surface text-sm font-semibold text-ink">{index + 1}</span>
                <div className="lg:mt-5">
                  <h3 className="text-lg font-semibold text-ink">{step.title}</h3>
                  <p className="text-sm text-ink-muted">{step.who}</p>
                  <p className="mt-2 text-sm text-ink-soft">{step.body}</p>
                  <p className="mt-3"><StatusBadge status={step.status} /></p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="roles" tone="surface" title="Four roles, each with its own workspace." intro="An account opens on the pages its role needs and nothing else.">
          <div className="border-t border-line-strong">
            <div aria-hidden className="hidden grid-cols-[13rem_minmax(0,1fr)_minmax(0,1.2fr)] gap-8 border-b border-line py-3 text-sm text-ink-muted md:grid">
              <span>Role</span><span>Works in</span><span>Responsible for</span>
            </div>
            <dl className="divide-y divide-line">
              {ROLES.map((role) => (
                <div key={role.title} className="grid gap-x-8 gap-y-1 py-5 md:grid-cols-[13rem_minmax(0,1fr)_minmax(0,1.2fr)]">
                  <dt className="font-serif text-xl font-medium text-ink">{role.title}</dt>
                  <dd className="text-ink-muted">{role.works}</dd>
                  <dd className="text-ink-soft">{role.does}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Section>

        <Section aside title="Processing and analytics that start from the same marks." intro="Nothing is exported to a spreadsheet to be worked out. The figures staff and students read are computed from the results on file.">
          <AnalyticsPreview />
          <dl className="mt-8 grid gap-6 sm:grid-cols-3">
            {PROCESSING.map((item) => (
              <div key={item.title}>
                <dt className="font-semibold text-ink">{item.title}</dt>
                <dd className="mt-1 text-sm text-ink-muted">{item.body}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <section className="bg-navy-900 py-16 sm:py-24">
          <div className={`${SHELL} grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16`}>
            <div>
              <h2 className={`${H2} text-white`}>Built so a result can be trusted.</h2>
              <p className="mt-4 max-w-md text-base text-on-navy-muted">The safeguards are part of how the system works, not settings someone has to remember.</p>
            </div>
            <dl className="divide-y divide-navy-line border-y border-navy-line">
              {SAFEGUARDS.map((item) => (
                <div key={item.title} className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[11rem_minmax(0,1fr)]">
                  <dt className="font-semibold text-white">{item.title}</dt>
                  <dd className="text-on-navy-muted">{item.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="bg-surface py-16 sm:py-20">
          <div className={`${SHELL} flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between`}>
            <div>
              <h2 className={H2}>Your results, in one place.</h2>
              <p className="mt-3 max-w-xl text-base text-ink-muted">Create a student account, or sign in with the account your institution gave you.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink to="/get-started" size="lg">Get started <ArrowRight aria-hidden className="size-4" /></ButtonLink>
              <ButtonLink to="/sign-in" size="lg" variant="secondary">Sign in</ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-navy-950 py-10 text-sm text-on-navy-muted">
        <div className={`${SHELL} flex flex-col gap-6 md:flex-row md:items-center md:justify-between`}>
          <div>
            <Wordmark tone="navy" />
            <p className="mt-3 max-w-sm">Student result management for universities, polytechnics and colleges. A PRJ 497 final-year project.</p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            {NAV.map((item) => <a key={item.href} href={item.href} className={FOOT_LINK}>{item.label}</a>)}
            <Link to="/sign-in" className={FOOT_LINK}>Sign in</Link>
            <Link to="/get-started" className={FOOT_LINK}>Get started</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

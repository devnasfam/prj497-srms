import { ArrowRight } from 'lucide-react';
import { Wordmark } from '@/shell/Wordmark';
import { buttonClass, ButtonLink } from '@/ui';
import { FEATURES, ROLES, SAFEGUARDS, STEPS } from './landing/content';
import { ProductPreview } from './landing/ProductPreview';
import { Entry, Section } from './landing/Section';

const NAV_LINK = 'hidden min-h-11 items-center rounded-sm px-3 text-sm text-ink-soft hover:text-ink md:inline-flex';

export default function Landing() {
  return (
    <div id="top">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
        <nav aria-label="Site" className="mx-auto flex h-16 max-w-6xl items-center gap-1 px-5 sm:px-8">
          <a href="#top" className="mr-auto rounded-sm"><Wordmark /></a>
          <a href="#top" className={NAV_LINK}>Home</a>
          <a href="#features" className={NAV_LINK}>Features</a>
          <a href="#how-it-works" className={NAV_LINK}>How It Works</a>
          <ButtonLink to="/sign-in" variant="ghost" size="sm">Sign In</ButtonLink>
          <ButtonLink to="/activate" size="sm">Get Started</ButtonLink>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pb-32">
          <div className="stagger">
            <p className="text-xs font-medium tracking-widest text-primary-ink uppercase">Student Result Management System</p>
            <h1 className="mt-4 font-serif text-[2.5rem] leading-[1.05] font-medium tracking-tight text-ink sm:text-6xl">Academic Results, Managed with Confidence.</h1>
            <p className="mt-5 max-w-md text-lg text-ink-soft">A secure platform for managing student records, processing results and understanding academic performance.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/sign-in" size="lg">Access Portal <ArrowRight aria-hidden className="size-4" /></ButtonLink>
              <a href="#features" className={buttonClass('secondary', 'lg')}>Explore Features</a>
            </div>
          </div>
          <div className="animate-reveal [animation-delay:200ms]"><ProductPreview /></div>
        </section>

        <Section id="features" eyebrow="Main features" title="Everything a results office handles, in one place." tone="surface">
          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((item) => <Entry key={item.title} {...item} />)}
          </div>
        </Section>

        <Section id="how-it-works" eyebrow="How the system works" title="Five steps from a score to a published result." intro="A result moves in one direction, and each step belongs to one role.">
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((step, index) => (
              <li key={step.title} className="border-t-2 border-navy-900 pt-4">
                <p className="num font-serif text-3xl text-line-strong">{String(index + 1).padStart(2, '0')}</p>
                <h3 className="mt-2 font-semibold text-ink">{step.title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section eyebrow="User roles" title="Four roles, each with its own desk." tone="surface">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-lg border border-line bg-paper p-5">
                <Icon aria-hidden className="size-5 text-navy-700" />
                <h3 className="mt-3 font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{body}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="Security and accuracy" title="Built so a result can be trusted." intro="The safeguards are part of how the system works, not settings someone has to remember.">
          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {SAFEGUARDS.map((item) => <Entry key={item.title} {...item} />)}
          </div>
        </Section>

        <section className="bg-navy-900 py-16 text-center sm:py-20">
          <div className="mx-auto max-w-2xl px-5">
            <h2 className="font-serif text-3xl leading-tight font-medium text-white sm:text-4xl">Your results are kept here.</h2>
            <p className="mt-3 text-on-navy-muted">Sign in with your institutional email, or activate your account if this is your first visit.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink to="/sign-in" size="lg" className="focus-visible:outline-on-navy">Access Portal</ButtonLink>
              <ButtonLink to="/activate" size="lg" variant="secondary" className="focus-visible:outline-on-navy">Activate account</ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-navy-950 py-8 text-sm text-on-navy-muted">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Wordmark tone="navy" />
          <p>A PRJ 497 final-year project. Student Result Management System.</p>
        </div>
      </footer>
    </div>
  );
}

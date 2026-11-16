import { ButtonLink } from '@/ui';

/** Used for unknown public routes and for unknown paths inside a role section. */
export default function NotFound() {
  return (
    <div className="grid min-h-[70dvh] place-items-center px-5 text-center">
      <div>
        <p className="num font-serif text-6xl font-medium text-line-strong">404</p>
        <h1 className="mt-3 font-serif text-2xl font-medium text-ink">This page is not on record</h1>
        <p className="mt-2 text-sm text-ink-muted">The address may be mistyped, or the page may have moved.</p>
        <ButtonLink to="/sign-in" className="mt-6">Go to my dashboard</ButtonLink>
      </div>
    </div>
  );
}

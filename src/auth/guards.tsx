import type { ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import type { Role } from '@shared/models';
import { HOME_PATH } from '@shared/permissions';
import { PageSpinner } from '@/ui';
import { useAuth, type AuthState } from './context';
import { safeNextPath } from './redirect';

/**
 * Where a signed-in account that may not proceed is sent, or null when it may.
 * An account with no record is a self-registered student who has not been
 * approved yet: it belongs on /onboarding. A record that is not active lands
 * on /suspended.
 */
function blockedPath({ profile }: AuthState): string | null {
  if (!profile) return '/onboarding';
  if (profile.status !== 'active') return '/suspended';
  return null;
}

/** Wrap a route: signed out goes to /sign-in (with a return path), no record to /onboarding, wrong role to /unauthorized. */
export function RequireRole({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  const state = useAuth();
  const location = useLocation();
  if (state.loading) return <PageSpinner />;
  if (!state.firebaseUser) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/sign-in?next=${next}`} replace />;
  }
  const blocked = blockedPath(state) ?? (state.profile && !roles.includes(state.profile.role) ? '/unauthorized' : null);
  return blocked ? <Navigate to={blocked} replace /> : <>{children}</>;
}

/** Wrap sign-in pages: an account that is already signed in goes to ?next or its home. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const state = useAuth();
  const [params] = useSearchParams();
  if (state.loading) return <PageSpinner />;
  if (!state.firebaseUser) return <>{children}</>;
  const blocked = blockedPath(state);
  if (blocked || !state.profile) return <Navigate to={blocked ?? '/onboarding'} replace />;
  return <Navigate to={safeNextPath(params.get('next'), HOME_PATH[state.profile.role])} replace />;
}

/** Wrap /onboarding: only a signed-in account with NO record stays; an account with one goes to its home. */
export function RequireNoProfile({ children }: { children: (user: User) => ReactNode }) {
  const state = useAuth();
  if (state.loading) return <PageSpinner />;
  if (!state.firebaseUser) return <Navigate to="/sign-in" replace />;
  if (!state.profile) return <>{children(state.firebaseUser)}</>;
  return <Navigate to={blockedPath(state) ?? HOME_PATH[state.profile.role]} replace />;
}

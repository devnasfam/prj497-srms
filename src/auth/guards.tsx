import type { ReactNode } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import type { Role } from '@shared/models';
import { HOME_PATH } from '@shared/permissions';
import { PageSpinner } from '@/ui';
import { useAuth, type AuthState } from './context';
import { safeNextPath } from './redirect';

/**
 * Where a signed-in account that may not proceed is sent, or null when it may.
 * A record that cannot be read is either missing or not active; both land on
 * /suspended only when the record says so, otherwise /unauthorized.
 */
function blockedPath({ profile }: AuthState): string | null {
  if (!profile) return '/unauthorized';
  if (profile.status !== 'active') return '/suspended';
  return null;
}

/** Wrap a route: signed out goes to /sign-in (with a return path), wrong role to /unauthorized. */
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
  if (blocked || !state.profile) return <Navigate to={blocked ?? '/unauthorized'} replace />;
  return <Navigate to={safeNextPath(params.get('next'), HOME_PATH[state.profile.role])} replace />;
}

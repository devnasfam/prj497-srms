import { createContext, useContext } from 'react';
import type { User } from 'firebase/auth';
import type { UserDoc } from '@shared/models';

export interface AuthState {
  firebaseUser: User | null;
  /** users/{uid}, live. Null when signed out, when there is no record, or when the account may not read it (not active). */
  profile: UserDoc | null;
  /** True until the first auth state and, when signed in, the first profile read have arrived. */
  loading: boolean;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error('useAuth must be used inside <AuthProvider>.');
  return state;
}

/** For pages behind RequireRole, where a profile is guaranteed. */
export function useProfile(): UserDoc {
  const { profile } = useAuth();
  if (!profile) throw new Error('useProfile must be used on a page behind <RequireRole>.');
  return profile;
}

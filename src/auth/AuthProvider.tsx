import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut as firebaseSignOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { COLLECTIONS, type UserDoc } from '@shared/models';
import { auth, db } from '@/lib/firebase';
import { AuthContext, type AuthState } from './context';

const signOut = () => firebaseSignOut(auth);

type Session = { user: User | null; profile: UserDoc | null; loading: boolean };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ user: null, profile: null, loading: true });

  useEffect(() => {
    let stopProfile = () => {};
    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile();
      if (!user) {
        setSession({ user: null, profile: null, loading: false });
        return;
      }
      setSession({ user, profile: null, loading: true });
      // The one realtime listener in the app: a suspension or role change applies at once.
      stopProfile = onSnapshot(
        doc(db, COLLECTIONS.users, user.uid),
        (snapshot) => setSession({ user, profile: snapshot.exists() ? (snapshot.data() as UserDoc) : null, loading: false }),
        // The rules refuse this read for an account that is not active or has no record.
        () => setSession({ user, profile: null, loading: false }),
      );
    });
    return () => {
      stopProfile();
      stopAuth();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({ firebaseUser: session.user, profile: session.profile, loading: session.loading, signOut }),
    [session],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

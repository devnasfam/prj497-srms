import { useAuth } from '@/auth/context';
import { Button, ButtonLink } from '@/ui';
import { AuthLayout } from './AuthLayout';

function SignOutButton() {
  const { firebaseUser, signOut } = useAuth();
  if (!firebaseUser) return <ButtonLink to="/sign-in" variant="secondary" className="w-full">Go to sign in</ButtonLink>;
  return <Button variant="secondary" className="w-full" onClick={() => void signOut()}>Sign out</Button>;
}

export function Unauthorized() {
  return (
    <AuthLayout title="You do not have access to this page" intro="Your account has no record that allows it, or the page belongs to a different role. If you think this is a mistake, contact the registry.">
      <div className="space-y-2">
        <ButtonLink to="/sign-in" className="w-full">Go to my dashboard</ButtonLink>
        <SignOutButton />
      </div>
    </AuthLayout>
  );
}

export function Suspended() {
  return (
    <AuthLayout title="Your account is not active" intro="It has been suspended or deactivated, so the portal is closed to it for now. Your records are unchanged. Contact the registry to have it reviewed.">
      <SignOutButton />
    </AuthLayout>
  );
}

export function SessionExpired() {
  return (
    <AuthLayout title="Your session has ended" intro="For your security you were signed out. Sign in again to continue where you left off.">
      <ButtonLink to="/sign-in" className="w-full">Sign in again</ButtonLink>
    </AuthLayout>
  );
}

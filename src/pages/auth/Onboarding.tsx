import { useEffect, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { sendEmailVerification, type User } from 'firebase/auth';
import { Clock, MailCheck } from 'lucide-react';
import { COLLECTIONS, type SignupDoc, type UserDoc } from '@shared/models';
import { HOME_PATH } from '@shared/permissions';
import { useAuth } from '@/auth/context';
import { callAction } from '@/lib/api';
import { getDocById, useAsync } from '@/lib/data';
import { Alert, Button, Field, Input, Spinner } from '@/ui';
import { AuthLayout, authLink } from './AuthLayout';
import { authErrorMessage } from './firebase-errors';
import { IdentityFields } from './IdentityFields';
import { registrationSchema, SIGNUP_ROLE_LABEL, signupInput, type RegistrationFields, type RegistrationValues } from './schemas';
import { clearSignupState, loadDraft, markVerificationSent, verificationSentAt } from './signupDraft';

const RESEND_WAIT_SECONDS = 60;
const STATUS_POLL_MS = 15_000;

function Frame({ step, title, intro, user, children }: { step: 1 | 2 | 3; title: string; intro?: ReactNode; user: User; children: ReactNode }) {
  const { signOut } = useAuth();
  const leave = () => {
    clearSignupState();
    void signOut();
  };
  return (
    <AuthLayout
      title={title}
      intro={intro}
      footer={<>Signed in as <span className="font-medium text-ink">{user.email}</span>. <button type="button" onClick={leave} className={authLink}>Sign out</button></>}
    >
      <p className="num mb-4 text-xs font-medium tracking-wide text-ink-muted uppercase">Step {step} of 3</p>
      {children}
    </AuthLayout>
  );
}

/** Step 1. The server refuses a registration request until the ID token says the email is verified. */
function VerifyEmail({ user, onVerified }: { user: User; onVerified: () => void }) {
  const [sentAt, setSentAt] = useState(verificationSentAt);
  const [now, setNow] = useState(() => Date.now());
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One tick drives the countdown and notices the email the sign-up page sent a moment ago.
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      setSentAt(verificationSentAt());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const wait = sentAt ? Math.max(0, RESEND_WAIT_SECONDS - Math.floor((now - sentAt) / 1000)) : 0;

  const send = async () => {
    setError(null);
    setSending(true);
    try {
      await sendEmailVerification(user, { url: `${window.location.origin}/onboarding` });
      markVerificationSent();
      setSentAt(verificationSentAt());
      setNow(Date.now());
    } catch (caught) {
      setError(authErrorMessage(caught, 'The email could not be sent. Try again in a moment.'));
    } finally {
      setSending(false);
    }
  };

  const check = async () => {
    setError(null);
    setChecking(true);
    try {
      await user.reload();
      if (!user.emailVerified) return setError('This address is not verified yet. Open the link in the email, then try again.');
      await user.getIdToken(true);
      onVerified();
    } catch (caught) {
      setError(authErrorMessage(caught, 'We could not check your email just now. Try again in a moment.'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <Frame step={1} title="Verify your email" user={user}>
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-surface p-5">
          <MailCheck aria-hidden className={sentAt ? 'mb-3 size-6 text-success' : 'mb-3 size-6 text-ink-muted'} />
          <p className="text-sm text-ink-soft" aria-live="polite">
            {sentAt
              ? <>Sent. A verification link is on its way to <span className="font-medium break-all text-ink">{user.email}</span>. Open it, then come back here.</>
              : <>We need to confirm that <span className="font-medium break-all text-ink">{user.email}</span> is yours. Send yourself a verification link, open it, then come back here.</>}
          </p>
          <p className="mt-2 text-sm text-ink-muted">It can take a few minutes. Check your spam or junk folder too.</p>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        <Button className="w-full" loading={checking} onClick={() => void check()}>I have verified</Button>
        <Button variant="secondary" className="w-full" loading={sending} disabled={wait > 0} onClick={() => void send()}>
          {wait > 0 ? <>Resend available in <span className="num">{wait}s</span></> : sentAt ? 'Resend verification email' : 'Send verification email'}
        </Button>
      </div>
    </Frame>
  );
}

function RegistrationForm({ user, signup, onSubmitted }: { user: User; signup: SignupDoc | null; onSubmitted: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState, control } = useForm<RegistrationFields, unknown, RegistrationValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: signup
      ? { fullName: signup.fullName, role: signup.requestedRole ?? 'student', regNo: signup.regNo, staffNo: signup.staffNo ?? '' }
      : (loadDraft() ?? { fullName: user.displayName ?? '', role: 'student', regNo: '', staffNo: '' }),
  });
  const role = useWatch({ control, name: 'role' }) ?? 'student';

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      await callAction('signup.submit', signupInput(values));
      clearSignupState();
      onSubmitted();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your registration could not be sent. Try again.');
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <IdentityFields role={role} register={register} errors={formState.errors} />
      <Field label="Full name" error={formState.errors.fullName?.message} hint={role === 'student' ? 'As it appears on your admission documents.' : 'As it appears on your staff record.'}>
        <Input autoComplete="name" {...register('fullName')} />
      </Field>
      <Button type="submit" loading={formState.isSubmitting} className="w-full">{signup ? 'Send again' : 'Send for confirmation'}</Button>
    </form>
  );
}

/** Steps 2 and 3: the request, then what the institution decided. Read from signups/{uid}, the one document this account may read. */
function Registration({ user }: { user: User }) {
  const signup = useAsync(`signup:${user.uid}`, () => getDocById<SignupDoc>(COLLECTIONS.signups, user.uid));
  const status = signup.data?.status;
  const requestedRole = signup.data?.requestedRole ?? 'student';
  // Only an approved account has a users document; the administrator may have granted a different role than the one requested.
  const granted = useAsync(status === 'approved' ? `granted:${user.uid}` : null, () => getDocById<UserDoc>(COLLECTIONS.users, user.uid));
  const { reload } = signup;

  useEffect(() => {
    if (status !== 'pending') return;
    const timer = setInterval(reload, STATUS_POLL_MS);
    return () => clearInterval(timer);
  }, [status, reload]);

  if (signup.data === undefined) {
    return (
      <Frame step={2} title="Your registration" user={user}>
        {signup.error
          ? <Alert tone="danger" action={<Button size="sm" variant="secondary" onClick={reload}>Try again</Button>}>Your registration could not be loaded.</Alert>
          : <Spinner label="Loading your registration" />}
      </Frame>
    );
  }

  if (signup.data === null) {
    return (
      <Frame step={2} title="Confirm your details" intro="Your email is verified. Check what you are registering as, your name and your number, then send them to the institution." user={user}>
        <RegistrationForm user={user} signup={null} onSubmitted={reload} />
      </Frame>
    );
  }

  if (status === 'rejected') {
    return (
      <Frame step={3} title="Your registration needs a correction" user={user}>
        <div className="space-y-4">
          <Alert tone="warning" title="The institution did not confirm this registration">{signup.data.decisionComment ?? 'No reason was given.'}</Alert>
          <p className="text-sm text-ink-muted">Correct your details and send them again.</p>
          <RegistrationForm user={user} signup={signup.data} onSubmitted={reload} />
        </div>
      </Frame>
    );
  }

  if (status === 'approved') {
    // The AuthProvider's listener sees the new users document and RequireNoProfile redirects; the button is the fallback.
    return (
      <Frame step={3} title="Your registration is confirmed" intro="Opening your dashboard." user={user}>
        <Button className="w-full" onClick={() => window.location.assign(HOME_PATH[granted.data?.role ?? requestedRole])}>Go to my dashboard</Button>
      </Frame>
    );
  }

  return (
    <Frame step={3} title="Waiting for confirmation" user={user}>
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-surface p-5">
          <Clock aria-hidden className="mb-3 size-6 text-warning" />
          <p className="text-sm text-ink-soft">{requestedRole === 'student' ? 'Your registration is waiting for the institution to confirm it.' : 'Your request for staff access is waiting for an administrator.'}</p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-ink-muted">Name</dt><dd className="text-ink">{signup.data.fullName}</dd>
            <dt className="text-ink-muted">Registering as</dt><dd className="text-ink">{SIGNUP_ROLE_LABEL[requestedRole]}</dd>
            <dt className="text-ink-muted">{requestedRole === 'student' ? 'Registration number' : 'Staff number'}</dt><dd className="num text-ink">{requestedRole === 'student' ? signup.data.regNo : signup.data.staffNo}</dd>
          </dl>
          <p className="mt-4 text-sm text-ink-muted">This page updates by itself. You can close it and sign in later.</p>
        </div>
        <Button variant="secondary" className="w-full" loading={signup.loading} onClick={reload}>Check again</Button>
      </div>
    </Frame>
  );
}

type Phase = 'checking' | 'unverified' | 'verified';

/** For a signed-in account with no users document (RequireNoProfile guarantees it). */
export default function Onboarding({ user }: { user: User }) {
  const [phase, setPhase] = useState<Phase>('checking');

  // The link may have been opened in another tab or on another device: ask Firebase, and refresh the token the server reads.
  useEffect(() => {
    let live = true;
    const settle = (next: Phase) => live && setPhase(next);
    user.reload()
      .then(async () => {
        if (!user.emailVerified) return settle('unverified');
        await user.getIdToken(true);
        settle('verified');
      })
      .catch(() => settle(user.emailVerified ? 'verified' : 'unverified'));
    return () => {
      live = false;
    };
  }, [user]);

  if (phase === 'checking') return <Frame step={1} title="Verify your email" user={user}><Spinner label="Checking your email" /></Frame>;
  if (phase === 'unverified') return <VerifyEmail user={user} onVerified={() => setPhase('verified')} />;
  return <Registration user={user} />;
}

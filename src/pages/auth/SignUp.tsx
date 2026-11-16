import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FirebaseError } from 'firebase/app';
import { createUserWithEmailAndPassword, sendEmailVerification, updateProfile } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Alert, Button, Field, Input } from '@/ui';
import { AuthLayout, authLink } from './AuthLayout';
import { authErrorMessage, PASSWORD_HINT } from './firebase-errors';
import { PasswordInput } from './PasswordInput';
import { signUpSchema, type SignUpValues } from './schemas';
import { markVerificationSent, saveDraft } from './signupDraft';

/**
 * Creates the Firebase account only. It has no role and no record until an
 * administrator approves the registration request made on /onboarding, where
 * RedirectIfSignedIn (which wraps this route) sends the new account at once.
 */
export default function SignUp() {
  const { register, handleSubmit, formState } = useForm<SignUpValues>({ resolver: zodResolver(signUpSchema) });
  const [error, setError] = useState<string | null>(null);
  const [emailTaken, setEmailTaken] = useState(false);
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ fullName, email, regNo, password }) => {
    setError(null);
    setEmailTaken(false);
    saveDraft({ fullName, regNo });
    try {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      // The page is already on its way to /onboarding; these finish in the background.
      await updateProfile(user, { displayName: fullName }).catch(() => undefined);
      await sendEmailVerification(user, { url: `${window.location.origin}/onboarding` });
      markVerificationSent();
    } catch (caught) {
      // After the account exists, a failed email is retried from /onboarding ("Resend").
      if (auth.currentUser) return;
      if (caught instanceof FirebaseError && caught.code === 'auth/email-already-in-use') return setEmailTaken(true);
      setError(authErrorMessage(caught, 'The account could not be created. Check the details and try again.'));
    }
  });

  return (
    <AuthLayout
      title="Create student account"
      intro="For students who are not yet on the institution's record. Your registration is confirmed by the institution before you can see results."
      footer={<>Already have an account? <Link to="/sign-in" className={authLink}>Sign in</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {emailTaken && (
          <Alert tone="warning">
            An account with this email already exists. <Link to="/sign-in" className={authLink}>Sign in</Link>, or{' '}
            <Link to="/activate" className={authLink}>activate your account</Link> if this is your first visit.
          </Alert>
        )}
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Full name" error={errors.fullName?.message} hint="As it appears on your admission documents.">
          <Input autoComplete="name" {...register('fullName')} />
        </Field>
        <Field label="Email" error={errors.email?.message} hint="We send a verification link to this address.">
          <Input type="email" autoComplete="email" inputMode="email" {...register('email')} />
        </Field>
        <Field label="Registration number" error={errors.regNo?.message}>
          <Input autoComplete="off" autoCapitalize="characters" className="num" {...register('regNo')} />
        </Field>
        <Field label="Password" error={errors.password?.message} hint={PASSWORD_HINT}>
          <PasswordInput autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label="Confirm password" error={errors.confirmPassword?.message}>
          <PasswordInput autoComplete="new-password" {...register('confirmPassword')} />
        </Field>
        <Button type="submit" loading={isSubmitting} className="w-full">Create account</Button>
      </form>
    </AuthLayout>
  );
}

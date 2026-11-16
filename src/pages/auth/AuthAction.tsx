import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { z } from 'zod';
import { auth } from '@/lib/firebase';
import { Alert, Button, ButtonLink, Field, PageSpinner } from '@/ui';
import { AuthLayout } from './AuthLayout';
import { authErrorMessage, PASSWORD_HINT, PASSWORD_MIN } from './firebase-errors';
import { PasswordInput } from './PasswordInput';

const schema = z
  .object({ password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'The two passwords do not match.' });
type Values = z.infer<typeof schema>;

type Stage = { name: 'checking' } | { name: 'invalid' } | { name: 'form'; email: string } | { name: 'done' };

/** /auth/action?mode=resetPassword&oobCode=... : the page the emailed link opens. */
export default function AuthAction() {
  const [params] = useSearchParams();
  const code = params.get('mode') === 'resetPassword' ? params.get('oobCode') : null;
  const [stage, setStage] = useState<Stage>(code ? { name: 'checking' } : { name: 'invalid' });
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!code) return;
    verifyPasswordResetCode(auth, code).then(
      (email) => setStage({ name: 'form', email }),
      () => setStage({ name: 'invalid' }),
    );
  }, [code]);

  const submit = handleSubmit(async ({ password }) => {
    if (!code) return;
    setError(null);
    try {
      await confirmPasswordReset(auth, code, password);
      setStage({ name: 'done' });
    } catch (caught) {
      setError(authErrorMessage(caught, 'This link is no longer valid. Request a new one.'));
    }
  });

  if (stage.name === 'checking') return <PageSpinner />;

  if (stage.name === 'invalid') {
    return (
      <AuthLayout title="This link cannot be used" intro="It may have expired or been used already. Links work once and for a limited time.">
        <ButtonLink to="/forgot-password" className="w-full">Request a new link</ButtonLink>
      </AuthLayout>
    );
  }

  if (stage.name === 'done') {
    return (
      <AuthLayout title="Password set" intro="You can now sign in with your new password.">
        <ButtonLink to="/sign-in" className="w-full">Go to sign in</ButtonLink>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set your password" intro={<>For <span className="font-medium text-ink">{stage.email}</span></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="New password" hint={PASSWORD_HINT} error={formState.errors.password?.message}>
          <PasswordInput autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label="Confirm new password" error={formState.errors.confirm?.message}>
          <PasswordInput autoComplete="new-password" {...register('confirm')} />
        </Field>
        <Button type="submit" loading={formState.isSubmitting} className="w-full">Set password</Button>
      </form>
    </AuthLayout>
  );
}

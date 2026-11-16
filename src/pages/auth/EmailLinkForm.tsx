import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { sendPasswordResetEmail } from 'firebase/auth';
import { MailCheck } from 'lucide-react';
import { z } from 'zod';
import { auth } from '@/lib/firebase';
import { Alert, Button, Field, Input } from '@/ui';
import { AuthLayout, authLink } from './AuthLayout';
import { authErrorMessage, isNetworkError } from './firebase-errors';

const schema = z.object({ email: z.string().trim().min(1, 'Enter your email address.').email('Enter a valid email address.') });
type Values = z.infer<typeof schema>;

/**
 * Activation and password recovery are the same act: Firebase emails a link
 * for setting a password. The confirmation is identical whether or not the
 * address has an account, so the form cannot be used to look people up.
 */
export function EmailLinkForm({ title, intro, submitLabel }: { title: string; intro: string; submitLabel: string }) {
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = handleSubmit(async ({ email }) => {
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (caught) {
      if (isNetworkError(caught)) return setError(authErrorMessage(caught));
      // Any other failure (no such account included) gets the same neutral answer.
    }
    setSentTo(email);
  });

  const back = <Link to="/sign-in" className={authLink}>Back to sign in</Link>;

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" footer={back}>
        <div className="rounded-lg border border-line bg-surface p-5">
          <MailCheck aria-hidden className="mb-3 size-6 text-success" />
          <p className="text-sm text-ink-soft">
            If <span className="font-medium text-ink">{sentTo}</span> is on an institutional record, a link for setting your password is on its way. It can take a few minutes; check your spam folder too.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={title} intro={intro} footer={back}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Email" error={formState.errors.email?.message} hint="The address your institution holds for you.">
          <Input type="email" autoComplete="email" inputMode="email" {...register('email')} />
        </Field>
        <Button type="submit" loading={formState.isSubmitting} className="w-full">{submitLabel}</Button>
      </form>
    </AuthLayout>
  );
}

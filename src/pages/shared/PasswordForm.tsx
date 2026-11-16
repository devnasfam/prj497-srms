import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, type User } from 'firebase/auth';
import { z } from 'zod';
import { authErrorMessage, PASSWORD_HINT, PASSWORD_MIN } from '@/pages/auth/firebase-errors';
import { PasswordInput } from '@/pages/auth/PasswordInput';
import { Alert, Button, Field, useToast } from '@/ui';

const schema = z
  .object({
    current: z.string().min(1, 'Enter your current password.'),
    password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'The two passwords do not match.' });
type Values = z.infer<typeof schema>;

/** Confirms the current password with Firebase before setting the new one. */
export function PasswordForm({ user }: { user: User }) {
  const toast = useToast();
  const { register, handleSubmit, reset, formState } = useForm<Values>({ resolver: zodResolver(schema) });
  const [error, setError] = useState<string | null>(null);
  const { errors } = formState;

  const submit = handleSubmit(async ({ current, password }) => {
    setError(null);
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? '', current));
      await updatePassword(user, password);
      reset();
      toast.success('Password changed.');
    } catch (caught) {
      setError(authErrorMessage(caught, 'Your current password is not correct.'));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="max-w-sm space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Current password" error={errors.current?.message}>
        <PasswordInput autoComplete="current-password" {...register('current')} />
      </Field>
      <Field label="New password" hint={PASSWORD_HINT} error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" {...register('password')} />
      </Field>
      <Field label="Confirm new password" error={errors.confirm?.message}>
        <PasswordInput autoComplete="new-password" {...register('confirm')} />
      </Field>
      <Button type="submit" loading={formState.isSubmitting}>Change password</Button>
    </form>
  );
}

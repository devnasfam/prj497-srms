import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { z } from 'zod';
import { auth } from '@/lib/firebase';
import { Alert, Button, Field, Input } from '@/ui';
import { AuthLayout, authLink } from './AuthLayout';
import { authErrorMessage } from './firebase-errors';
import { PasswordInput } from './PasswordInput';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
type Values = z.infer<typeof schema>;

/** On success RedirectIfSignedIn (which wraps this route) sends the account to ?next or its home. */
export default function SignIn() {
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });
  const [error, setError] = useState<string | null>(null);
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async ({ email, password }) => {
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (caught) {
      setError(authErrorMessage(caught));
    }
  });

  return (
    <AuthLayout
      title="Sign in"
      intro="Use the email address and password of your Marksheet account."
      footer={<>First time here? <Link to="/activate" className={authLink}>Activate your account</Link> or <Link to="/sign-up" className={authLink}>create a student account</Link>.</>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="username" inputMode="email" {...register('email')} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" {...register('password')} />
        </Field>
        <Button type="submit" loading={isSubmitting} className="w-full">Sign in</Button>
        <p className="text-center text-sm"><Link to="/forgot-password" className={authLink}>Forgot your password?</Link></p>
      </form>
    </AuthLayout>
  );
}

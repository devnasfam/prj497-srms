import { Link } from 'react-router-dom';
import { ArrowRight, LogIn, UserPlus, type LucideIcon } from 'lucide-react';
import { AuthLayout, authLink } from './AuthLayout';

function Choice({ to, icon: Icon, title, body }: { to: string; icon: LucideIcon; title: string; body: string }) {
  return (
    <Link to={to} className="group flex items-center gap-4 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-paper-deep">
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-ink"><Icon aria-hidden className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-muted">{body}</span>
      </span>
      <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

export default function GetStarted() {
  return (
    <AuthLayout
      title="Get started with Marksheet"
      intro="Choose how you want to continue."
      footer={
        <>
          Staff, or a student already on your institution's record? <Link to="/activate" className={authLink}>Activate your account</Link>. We email a password link to the address on record.
        </>
      }
    >
      <div className="space-y-3">
        <Choice to="/sign-up" icon={UserPlus} title="Create an account" body="Students, lecturers and examination officers register here. An administrator confirms your access." />
        <Choice to="/sign-in" icon={LogIn} title="Sign in to existing account" body="You already have a password." />
      </div>
    </AuthLayout>
  );
}

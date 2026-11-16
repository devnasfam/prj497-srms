import { Link } from 'react-router-dom';
import { ChevronDown, CircleUser, LogOut } from 'lucide-react';
import { ROLE_LABEL } from '@shared/models';
import { useAuth, useProfile } from '@/auth/context';
import { initials } from '@/lib/format';

const ITEM = 'flex min-h-11 w-full items-center gap-2.5 px-3 text-sm text-ink transition-colors duration-150 hover:bg-paper active:bg-paper-deep focus-visible:-outline-offset-2 sm:min-h-9';

/** Name, role, Profile and Sign out. A native <details>, so it works with the keyboard as it is. */
export function AccountMenu() {
  const profile = useProfile();
  const { signOut } = useAuth();
  const close = (event: React.MouseEvent<HTMLElement>) => event.currentTarget.closest('details')?.removeAttribute('open');

  return (
    <details className="group relative">
      <summary className="flex min-h-11 list-none items-center gap-2 rounded-md px-1.5 transition-colors duration-150 hover:bg-paper-deep active:bg-line [&::-webkit-details-marker]:hidden" aria-label="Account menu">
        <span className="grid size-8 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary-ink">{initials(profile.fullName)}</span>
        <span className="hidden max-w-40 truncate text-sm font-medium text-ink sm:block">{profile.fullName}</span>
        <ChevronDown aria-hidden className="size-4 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-60 animate-pop overflow-hidden rounded-md border border-line bg-surface shadow-pop">
        <div className="border-b border-line px-3 py-2.5">
          <p className="truncate text-sm font-medium text-ink">{profile.fullName}</p>
          <p className="truncate text-xs text-ink-muted">{ROLE_LABEL[profile.role]}</p>
        </div>
        <Link to="/account" onClick={close} className={ITEM}>
          <CircleUser aria-hidden className="size-4 text-ink-muted" /> Profile
        </Link>
        <button type="button" onClick={() => void signOut()} className={ITEM}>
          <LogOut aria-hidden className="size-4 text-ink-muted" /> Sign out
        </button>
      </div>
    </details>
  );
}

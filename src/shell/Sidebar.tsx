import { NavLink } from 'react-router-dom';
import { ROLE_LABEL, type Role } from '@shared/models';
import { cx } from '@/ui';
import { NAV } from './nav';
import { Wordmark } from './Wordmark';

/** The navy navigation column. Rendered fixed on desktop and inside the drawer on mobile. */
export function Sidebar({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col bg-navy-900 text-on-navy">
      <div className="flex h-14 shrink-0 items-center border-b border-navy-line px-5">
        <Wordmark tone="navy" />
      </div>
      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {NAV[role].map((group, index) => (
          <div key={group.label ?? index}>
            {group.label && <p className="mb-1.5 px-2.5 text-xs text-on-navy-muted">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cx(
                        'flex min-h-11 items-center gap-3 rounded-md px-2.5 text-sm transition-colors duration-150 focus-visible:outline-on-navy active:bg-navy-700 lg:min-h-9',
                        isActive ? 'bg-navy-800 font-medium text-white shadow-[inset_2px_0_0_var(--color-navy-accent)]' : 'text-on-navy-muted hover:bg-navy-800 hover:text-white',
                      )
                    }
                  >
                    <item.icon aria-hidden className="size-4 shrink-0" />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-navy-line px-5 py-3">
        <p className="text-sm text-on-navy">{ROLE_LABEL[role]}</p>
        <p className="text-xs text-on-navy-muted">PRJ 497 final-year project</p>
      </div>
    </div>
  );
}

import { NavLink } from 'react-router-dom';
import { ROLE_LABEL, type Role } from '@shared/models';
import { cx } from '@/ui';
import { NAV } from './nav';
import { Wordmark } from './Wordmark';

/** The navy navigation column. Rendered fixed on desktop and inside the drawer on mobile. */
export function Sidebar({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col bg-navy-900 text-on-navy">
      <div className="border-b border-navy-line px-5 py-4">
        <Wordmark tone="navy" />
        <p className="mt-1 text-xs tracking-wide text-on-navy-muted uppercase">{ROLE_LABEL[role]}</p>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV[role].map((group, index) => (
          <div key={group.label ?? index}>
            {group.label && <p className="mb-1.5 px-2 text-[0.6875rem] font-medium tracking-wider text-on-navy-muted uppercase">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cx(
                        'flex min-h-11 items-center gap-3 rounded-md px-2.5 text-sm transition-colors duration-150 focus-visible:outline-on-navy lg:min-h-9',
                        isActive ? 'bg-navy-700 font-medium text-white' : 'text-on-navy hover:bg-navy-800',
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
      <p className="border-t border-navy-line px-5 py-3 text-xs text-on-navy-muted">PRJ 497 final-year project</p>
    </div>
  );
}

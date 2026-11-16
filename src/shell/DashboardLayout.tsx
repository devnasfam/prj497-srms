import { Suspense, useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { CalendarDays, Menu } from 'lucide-react';
import { useProfile } from '@/auth/context';
import { DemoBanner, PageSpinner } from '@/ui';
import { AccountMenu } from './AccountMenu';
import { InstitutionContext, useInstitutionLoader } from './institution';
import { Sidebar } from './Sidebar';

/**
 * The signed-in frame: navy sidebar (a modal drawer below lg), top bar with
 * the current academic period and the account menu, then the page.
 * Must sit inside <RequireRole>. Pages render a <PageHeader> first.
 */
export function DashboardLayout({ children }: { children: ReactNode }) {
  const profile = useProfile();
  const institution = useInstitutionLoader();
  const drawer = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();
  const { settings, semester } = institution;

  useEffect(() => drawer.current?.close(), [pathname]);

  return (
    <InstitutionContext.Provider value={institution}>
      <div className="min-h-dvh lg:pl-64">
        <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block print:hidden">
          <Sidebar role={profile.role} />
        </aside>
        {/* A native modal dialog: focus is trapped, Esc closes it and focus returns to the menu button. */}
        <dialog
          ref={drawer}
          aria-label="Navigation"
          onClick={(event) => event.target === drawer.current && drawer.current.close()}
          className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-0 p-0 shadow-pop backdrop:bg-navy-950/45 open:animate-pop lg:hidden"
        >
          <Sidebar role={profile.role} onNavigate={() => drawer.current?.close()} />
        </dialog>

        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6 lg:px-8 print:hidden">
          <button type="button" onClick={() => drawer.current?.showModal()} aria-label="Open navigation" className="-ml-2 grid size-11 place-items-center rounded-md text-ink-soft transition-colors duration-150 hover:bg-paper-deep active:bg-line lg:hidden">
            <Menu aria-hidden className="size-5" />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {settings?.logoUrl && <img src={settings.logoUrl} alt={`${settings.name} logo`} className="size-7 shrink-0 rounded-sm object-contain" />}
            <p className="truncate text-sm font-medium text-ink">{settings?.name ?? 'Marksheet'}</p>
          </div>
          {semester && (
            <span className="hidden items-center gap-1.5 border-r border-line pr-4 text-[0.8125rem] text-ink-muted sm:inline-flex">
              <CalendarDays aria-hidden className="size-3.5" />
              <span><span className="num">{semester.sessionName}</span>, {semester.name}</span>
            </span>
          )}
          <AccountMenu />
        </header>
        {settings?.isDemo && <DemoBanner />}

        <main className="stagger mx-auto [&>*+*]:mt-6 w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<PageSpinner />}>{children}</Suspense>
        </main>
      </div>
    </InstitutionContext.Provider>
  );
}

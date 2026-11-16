import { lazy, useEffect, type ComponentType, type LazyExoticComponent } from 'react';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { ROLES, type Role } from '@shared/models';
import { AuthProvider } from '@/auth/AuthProvider';
import { RedirectIfSignedIn, RequireNoProfile, RequireRole } from '@/auth/guards';
import { setNavigator } from '@/lib/navigate';
import { DashboardLayout } from '@/shell/DashboardLayout';
import { ToastProvider } from '@/ui';
import Activate from '@/pages/auth/Activate';
import AuthAction from '@/pages/auth/AuthAction';
import ForgotPassword from '@/pages/auth/ForgotPassword';
import GetStarted from '@/pages/auth/GetStarted';
import NotFound from '@/pages/auth/NotFound';
import Onboarding from '@/pages/auth/Onboarding';
import SignIn from '@/pages/auth/SignIn';
import SignUp from '@/pages/auth/SignUp';
import { SessionExpired, Suspended, Unauthorized } from '@/pages/auth/StatusPages';
import Landing from '@/pages/public/Landing';

/** Each role's pages are one chunk, fetched only by that role. */
const SECTIONS: { path: string; roles: readonly Role[]; Section: LazyExoticComponent<ComponentType> }[] = [
  { path: '/admin/*', roles: ['admin'], Section: lazy(() => import('@/pages/admin/routes')) },
  { path: '/lecturer/*', roles: ['lecturer'], Section: lazy(() => import('@/pages/lecturer/routes')) },
  { path: '/officer/*', roles: ['exam_officer'], Section: lazy(() => import('@/pages/officer/routes')) },
  { path: '/student/*', roles: ['student'], Section: lazy(() => import('@/pages/student/routes')) },
  { path: '/account', roles: ROLES, Section: lazy(() => import('@/pages/shared/Account')) },
];

/** Hands the router's navigate to code outside React (lib/api.ts). */
function NavigatorBridge() {
  const navigate = useNavigate();
  useEffect(() => setNavigator((path) => void navigate(path, { replace: true })), [navigate]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <NavigatorBridge />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/sign-in" element={<RedirectIfSignedIn><SignIn /></RedirectIfSignedIn>} />
            <Route path="/get-started" element={<RedirectIfSignedIn><GetStarted /></RedirectIfSignedIn>} />
            <Route path="/sign-up" element={<RedirectIfSignedIn><SignUp /></RedirectIfSignedIn>} />
            <Route path="/onboarding" element={<RequireNoProfile>{(user) => <Onboarding user={user} />}</RequireNoProfile>} />
            <Route path="/activate" element={<RedirectIfSignedIn><Activate /></RedirectIfSignedIn>} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/auth/action" element={<AuthAction />} />
            <Route path="/unauthorized" element={<Unauthorized />} />
            <Route path="/suspended" element={<Suspended />} />
            <Route path="/session-expired" element={<SessionExpired />} />
            {SECTIONS.map(({ path, roles, Section }) => (
              <Route key={path} path={path} element={<RequireRole roles={roles}><DashboardLayout><Section /></DashboardLayout></RequireRole>} />
            ))}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

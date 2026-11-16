import { Route, Routes } from 'react-router-dom';
import NotFound from '@/pages/auth/NotFound';
import Overview from './Overview';
import Students from './Students';
import StudentDetail from './StudentDetail';
import Signups from './Signups';
import Staff from './Staff';
import Academic from './Academic';
import Offerings from './Offerings';
import OfferingDetail from './OfferingDetail';
import Results from './Results';
import Analytics from './Analytics';
import Reports from './Reports';
import Settings from './Settings';
import Audit from './Audit';

/** The admin section: one lazy chunk, mounted at /admin/* by App.tsx. */
export default function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="students" element={<Students />} />
      <Route path="students/:id" element={<StudentDetail />} />
      <Route path="signups" element={<Signups />} />
      <Route path="staff" element={<Staff />} />
      <Route path="academic" element={<Academic />} />
      <Route path="offerings" element={<Offerings />} />
      <Route path="offerings/:id" element={<OfferingDetail />} />
      <Route path="results" element={<Results />} />
      <Route path="analytics" element={<Analytics />} />
      <Route path="reports" element={<Reports />} />
      <Route path="settings" element={<Settings />} />
      <Route path="audit" element={<Audit />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

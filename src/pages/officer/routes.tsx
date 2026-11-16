import { Route, Routes } from 'react-router-dom';
import NotFound from '@/pages/auth/NotFound';
import Overview from './Overview';
import Reviews from './Reviews';
import ReviewDetail from './ReviewDetail';
import Corrections from './Corrections';
import Analytics from './Analytics';
import Reports from './Reports';

/** The officer section: one lazy chunk, mounted at /officer/* by App.tsx. */
export default function OfficerRoutes() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="reviews" element={<Reviews />} />
      <Route path="reviews/:offeringId" element={<ReviewDetail />} />
      <Route path="corrections" element={<Corrections />} />
      <Route path="analytics" element={<Analytics />} />
      <Route path="reports" element={<Reports />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

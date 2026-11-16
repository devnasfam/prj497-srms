import { Route, Routes } from 'react-router-dom';
import NotFound from '@/pages/auth/NotFound';
import Overview from './Overview';
import Courses from './Courses';
import CourseResults from './CourseResults';
import Submissions from './Submissions';
import Corrections from './Corrections';
import Analytics from './Analytics';

/** The lecturer section: one lazy chunk, mounted at /lecturer/* by App.tsx. */
export default function LecturerRoutes() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="courses" element={<Courses />} />
      <Route path="courses/:offeringId" element={<CourseResults />} />
      <Route path="submissions" element={<Submissions />} />
      <Route path="corrections" element={<Corrections />} />
      <Route path="analytics" element={<Analytics />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

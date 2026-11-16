import { Route, Routes } from 'react-router-dom';
import NotFound from '@/pages/auth/NotFound';
import Overview from './Overview';
import Courses from './Courses';
import Results from './Results';
import ResultSheet from './ResultSheet';
import Performance from './Performance';
import History from './History';

/** The student section: one lazy chunk, mounted at /student/* by App.tsx. */
export default function StudentRoutes() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="courses" element={<Courses />} />
      <Route path="results" element={<Results />} />
      <Route path="results/:semesterId" element={<ResultSheet />} />
      <Route path="performance" element={<Performance />} />
      <Route path="history" element={<History />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

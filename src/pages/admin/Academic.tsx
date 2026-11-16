import { PageHeader, Tabs, useTabParam } from '@/ui';
import { CoursesPanel } from './people/AcademicCourses';
import { PeriodsPanel } from './people/AcademicPeriods';
import { DepartmentsPanel, ProgrammesPanel } from './people/AcademicStructure';
import { useDepartments, useProgrammes, useSessions } from './people/lookups';

const TAB_IDS = ['departments', 'programmes', 'courses', 'sessions'] as const;
const TABS = [
  { id: 'departments', label: 'Departments' },
  { id: 'programmes', label: 'Programmes' },
  { id: 'courses', label: 'Courses' },
  { id: 'sessions', label: 'Sessions and semesters' },
] as const;

export default function Academic() {
  const [tab, setTab] = useTabParam(TAB_IDS);
  const departments = useDepartments();
  const programmes = useProgrammes();
  const sessions = useSessions();

  return (
    <>
      <PageHeader title="Academic setup" description="Departments, programmes, courses and the academic calendar. Select a row to edit it." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Academic setup" />
      {tab === 'departments' && <DepartmentsPanel departments={departments} />}
      {tab === 'programmes' && <ProgrammesPanel programmes={programmes} departments={departments.data} />}
      {tab === 'courses' && <CoursesPanel departments={departments.data} programmes={programmes.data} />}
      {tab === 'sessions' && <PeriodsPanel sessions={sessions} />}
    </>
  );
}

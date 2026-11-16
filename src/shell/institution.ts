import { createContext, useContext } from 'react';
import { COLLECTIONS, SETTINGS_DOC, type InstitutionSettings, type SemesterDoc } from '@shared/models';
import { getDocById, useAsync } from '@/lib/data';

export interface Institution {
  /** settings/institution; undefined while loading, null if it has not been created. */
  settings: InstitutionSettings | null | undefined;
  /** The current semester (carries the session name too), when one is set. */
  semester: SemesterDoc | null;
  loading: boolean;
  /** Call after settings.update or semesters.setCurrent. */
  reload: () => void;
}

export const InstitutionContext = createContext<Institution | null>(null);

/** Institution settings and the current academic period, loaded once by the dashboard shell. */
export function useInstitution(): Institution {
  const value = useContext(InstitutionContext);
  if (!value) throw new Error('useInstitution must be used inside <DashboardLayout>.');
  return value;
}

/** Used only by DashboardLayout to fill the context. */
export function useInstitutionLoader(): Institution {
  const { data, loading, reload } = useAsync('institution', async () => {
    const settings = await getDocById<InstitutionSettings>(COLLECTIONS.settings, SETTINGS_DOC);
    const semester = settings?.currentSemesterId ? await getDocById<SemesterDoc>(COLLECTIONS.semesters, settings.currentSemesterId) : null;
    return { settings, semester };
  });
  return { settings: data?.settings, semester: data?.semester ?? null, loading, reload };
}

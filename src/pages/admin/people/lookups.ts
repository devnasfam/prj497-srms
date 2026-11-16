import { orderBy } from 'firebase/firestore';
import { COLLECTIONS, ROLE_LABEL, STAFF_ROLES, type DepartmentDoc, type ProgrammeDoc, type SessionDoc } from '@shared/models';
import { listDocs, useAsync } from '@/lib/data';

const all = { pageSize: 200 };

export const useDepartments = () =>
  useAsync('lookup:departments', async () => (await listDocs<DepartmentDoc>(COLLECTIONS.departments, [orderBy('name')], all)).items);
export const useProgrammes = () =>
  useAsync('lookup:programmes', async () => (await listDocs<ProgrammeDoc>(COLLECTIONS.programmes, [orderBy('name')], all)).items);
export const useSessions = () =>
  useAsync('lookup:sessions', async () => (await listDocs<SessionDoc>(COLLECTIONS.sessions, [orderBy('order', 'desc')], all)).items);

export const toOptions = (items: readonly { id: string; name: string }[] | undefined) =>
  (items ?? []).map((item) => ({ value: item.id, label: item.name }));
export const nameOf = (items: readonly { id: string; name: string }[] | undefined, id: string | null) =>
  items?.find((item) => item.id === id)?.name ?? id ?? '';
export const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ');
export const ROLE_OPTIONS = STAFF_ROLES.map((value) => ({ value, label: ROLE_LABEL[value] }));

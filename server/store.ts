/** Typed access to the collections in shared/models.ts. The one place Firestore data is cast. */
import type { DocumentReference, Transaction } from 'firebase-admin/firestore';
import {
  COLLECTIONS, SETTINGS_DOC,
  type CorrectionDoc, type CourseDoc, type DepartmentDoc, type InstitutionSettings, type OfferingDoc, type ProgrammeDoc,
  type RegistrationDoc, type ResultDoc, type SemesterDoc, type SessionDoc, type SignupDoc, type StudentDoc, type SummaryDoc, type UserDoc,
} from '../shared/models';
import { db } from './admin';
import { conflict, notFound } from './errors';

export interface Docs {
  settings: InstitutionSettings;
  users: UserDoc;
  students: StudentDoc;
  departments: DepartmentDoc;
  programmes: ProgrammeDoc;
  sessions: SessionDoc;
  semesters: SemesterDoc;
  courses: CourseDoc;
  offerings: OfferingDoc;
  registrations: RegistrationDoc;
  results: ResultDoc;
  corrections: CorrectionDoc;
  summaries: SummaryDoc;
  signups: SignupDoc;
}
export type Kind = keyof Docs;

export const col = (name: keyof typeof COLLECTIONS) => db().collection(COLLECTIONS[name]);
export const ref = (name: keyof typeof COLLECTIONS, id: string): DocumentReference => col(name).doc(id);

export async function load<K extends Kind>(kind: K, id: string, tx?: Transaction): Promise<Docs[K] | null> {
  const snap = tx ? await tx.get(ref(kind, id)) : await ref(kind, id).get();
  return snap.exists ? (snap.data() as Docs[K]) : null;
}

export async function loadMany<K extends Kind>(kind: K, ids: readonly string[], tx?: Transaction): Promise<(Docs[K] | null)[]> {
  if (ids.length === 0) return [];
  const refs = ids.map((id) => ref(kind, id));
  const snaps = tx ? await tx.getAll(...refs) : await db().getAll(...refs);
  return snaps.map((snap) => (snap.exists ? (snap.data() as Docs[K]) : null));
}

export async function need<K extends Kind>(kind: K, id: string, what: string, tx?: Transaction): Promise<Docs[K]> {
  const doc = await load(kind, id, tx);
  if (!doc) throw notFound(what);
  return doc;
}

export async function needSettings(tx?: Transaction): Promise<InstitutionSettings> {
  const settings = await load('settings', SETTINGS_DOC, tx);
  if (!settings) throw conflict('Institution settings have not been saved yet. Save them before doing this.');
  return settings;
}

/** Run `task` over `items`, at most `limit` at a time, keeping order. */
export async function pool<T, R>(items: readonly T[], limit: number, task: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      out[index] = await task(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

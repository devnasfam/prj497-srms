import type { Transaction } from 'firebase-admin/firestore';
import { ids, SETTINGS_DOC, type PeriodStatus } from '../../shared/models';
import { db } from '../admin';
import { changes } from '../audit';
import { semesterDoc, sessionDoc } from '../build';
import { conflict, invalid, notFound } from '../errors';
import { col, load, need, needSettings, ref, type Docs } from '../store';
import type { AuditNote, Handlers } from '../types';

type Keyed = 'departments' | 'programmes' | 'sessions' | 'courses';
interface Period { startDate: string; endDate: string; status: PeriodStatus }

/**
 * Create-or-update for a record whose id is its normalized code. Creating an
 * existing code is a conflict; the code of an existing record never changes.
 */
async function saveKeyed<K extends Keyed>(
  kind: K, label: string, inputId: string | null, key: string,
  build: (id: string, existing: Docs[K] | null) => Docs[K],
  guard?: (tx: Transaction, existing: Docs[K]) => Promise<void>,
): Promise<{ data: { id: string }; audit: AuditNote }> {
  const id = ids.normalize(key);
  if (!id) throw invalid(`The ${label} code has no letters or digits.`);
  if (inputId !== null && inputId !== id) throw conflict(`The code of an existing ${label} cannot be changed.`);
  const { existing, saved } = await db().runTransaction(async (tx) => {
    const existing = await load(kind, id, tx);
    if (inputId === null && existing) throw conflict(`A ${label} with the code ${key} already exists.`);
    if (inputId !== null && !existing) throw notFound(`The ${label}`);
    if (existing && guard) await guard(tx, existing);
    const saved = build(id, existing);
    tx.set(ref(kind, id), saved);
    return { existing, saved };
  });
  const audit = { targetType: label, targetId: id };
  return { data: { id }, audit: existing ? { ...audit, summary: `Updated ${label} ${key}.`, ...changes(existing, saved) } : { ...audit, summary: `Created ${label} ${key}.` } };
}

function assertDates(period: Period): void {
  if (period.startDate >= period.endDate) throw invalid('The end date must be after the start date.');
}

/** A period with published results keeps its dates; its status may only move to completed. */
async function assertPeriodEditable(tx: Transaction, field: 'sessionId' | 'semesterId', id: string, existing: Period, next: Period): Promise<void> {
  const unchanged = existing.startDate === next.startDate && existing.endDate === next.endDate;
  if (unchanged && (existing.status === next.status || next.status === 'completed')) return;
  const published = await tx.get(col('offerings').where(field, '==', id).where('status', '==', 'published').limit(1));
  if (!published.empty) throw conflict('This period has published results. Only marking it completed is allowed.');
}

const stamps = (existing: { createdAt: number } | null, now: number) => ({ createdAt: existing?.createdAt ?? now, updatedAt: now });

export const academic: Handlers<'departments.save' | 'programmes.save' | 'sessions.save' | 'semesters.save' | 'semesters.setCurrent' | 'courses.save'> = {
  'departments.save': (input, ctx) =>
    saveKeyed('departments', 'department', input.id, input.code, (id, existing) => ({ id, name: input.name, code: input.code.toUpperCase(), ...stamps(existing, ctx.now) })),

  'programmes.save': async ({ id: inputId, ...fields }, ctx) => {
    await need('departments', fields.departmentId, 'The department');
    return saveKeyed('programmes', 'programme', inputId, fields.code, (id, existing) => ({ ...fields, id, code: fields.code.toUpperCase(), ...stamps(existing, ctx.now) }));
  },

  'courses.save': async ({ id: inputId, ...fields }, ctx) => {
    await need('departments', fields.departmentId, 'The department');
    if (fields.programmeId) await need('programmes', fields.programmeId, 'The programme');
    return saveKeyed('courses', 'course', inputId, fields.code, (id, existing) => ({ ...fields, id, code: fields.code.toUpperCase(), ...stamps(existing, ctx.now) }));
  },

  'sessions.save': async ({ id: inputId, name, ...period }, ctx) => {
    assertDates(period);
    if (Number(name.slice(5)) !== Number(name.slice(0, 4)) + 1) throw invalid('A session spans two consecutive years, such as 2025/2026.');
    return saveKeyed('sessions', 'session', inputId, name, (_id, existing) => sessionDoc(name, period, ctx.now, existing?.createdAt),
      (tx, existing) => assertPeriodEditable(tx, 'sessionId', existing.id, existing, period));
  },

  'semesters.save': async ({ sessionId, number, ...period }, ctx) => {
    assertDates(period);
    const id = ids.semester(sessionId, number);
    const { existing, saved } = await db().runTransaction(async (tx) => {
      const session = await need('sessions', sessionId, 'The session', tx);
      const existing = await load('semesters', id, tx);
      if (existing) await assertPeriodEditable(tx, 'semesterId', id, existing, period);
      const saved = semesterDoc(session, number, period, ctx.now, existing?.createdAt);
      tx.set(ref('semesters', id), saved);
      return { existing, saved };
    });
    const summary = `${existing ? 'Updated' : 'Created'} ${saved.name}, ${saved.sessionName}.`;
    return { data: { id }, audit: { targetType: 'semester', targetId: id, summary, ...(existing ? changes(existing, saved) : {}) } };
  },

  'semesters.setCurrent': async (input, ctx) => {
    const { semester, previous } = await db().runTransaction(async (tx) => {
      const settings = await needSettings(tx);
      const semester = await need('semesters', input.semesterId, 'The semester', tx);
      const complete = { status: 'completed', updatedAt: ctx.now };
      if (settings.currentSemesterId && settings.currentSemesterId !== semester.id) tx.update(ref('semesters', settings.currentSemesterId), complete);
      if (settings.currentSessionId && settings.currentSessionId !== semester.sessionId) tx.update(ref('sessions', settings.currentSessionId), complete);
      const active = { status: 'active', updatedAt: ctx.now };
      tx.update(ref('semesters', semester.id), active);
      tx.update(ref('sessions', semester.sessionId), active);
      tx.update(ref('settings', SETTINGS_DOC), { currentSessionId: semester.sessionId, currentSemesterId: semester.id, updatedAt: ctx.now });
      return { semester, previous: settings.currentSemesterId };
    });
    return {
      data: {},
      audit: { targetType: 'semester', targetId: semester.id, summary: `Made ${semester.name}, ${semester.sessionName} the current period.`, before: { currentSemesterId: previous }, after: { currentSemesterId: semester.id } },
    };
  },
};

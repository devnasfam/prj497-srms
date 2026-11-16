import type { Transaction } from 'firebase-admin/firestore';
import { validateAssessmentPolicy } from '../../shared/grading';
import { ids, MAX_CLASS_SIZE, type UserDoc } from '../../shared/models';
import { canChangeRegistrations } from '../../shared/workflow';
import { db } from '../admin';
import { loadBatch, writeBatch } from '../batch';
import { offeringDoc, registrationDoc, resultDoc } from '../build';
import { conflict, invalid, notFound } from '../errors';
import { col, load, loadMany, need, needSettings, ref } from '../store';
import type { Handlers } from '../types';

async function loadLecturers(tx: Transaction, uids: readonly string[]): Promise<UserDoc[]> {
  const unique = [...new Set(uids)];
  const users = await loadMany('users', unique, tx);
  const problems = unique.filter((_, i) => users[i]?.role !== 'lecturer' || users[i]?.status !== 'active');
  if (problems.length) throw invalid('Every assigned account must be an active lecturer.', problems);
  return users as UserDoc[];
}

const REGISTRATION_LOCKED = 'Registrations can change only before the results are first submitted.';

export const offerings: Handlers<'offerings.create' | 'offerings.assignLecturers' | 'registrations.add' | 'registrations.remove'> = {
  'offerings.create': async (input, ctx) => {
    const id = ids.offering(input.courseId, input.semesterId);
    const offering = await db().runTransaction(async (tx) => {
      const settings = await needSettings(tx);
      const course = await need('courses', input.courseId, 'The course', tx);
      const semester = await need('semesters', input.semesterId, 'The semester', tx);
      const lecturers = await loadLecturers(tx, input.lecturerUids);
      if (!course.active) throw conflict(`${course.code} is not an active course.`);
      if (await load('offerings', id, tx)) throw conflict(`${course.code} is already offered in that semester.`);

      // Version 0 marks a policy set for this offering alone, not a version of the institution's.
      const policy = input.assessmentPolicy ? { version: 0, ...input.assessmentPolicy } : settings.assessmentPolicy;
      const errors = validateAssessmentPolicy(policy);
      if (errors.length) throw invalid('The assessment policy is not valid.', errors);

      const doc = offeringDoc(course, semester, lecturers, policy, settings.gradingScheme, ctx.now);
      tx.create(ref('offerings', id), doc);
      return doc;
    });
    return {
      data: { id },
      audit: { targetType: 'offering', targetId: id, summary: `Offered ${offering.courseCode} in ${offering.semesterName}, ${offering.sessionName}.`, after: { lecturerUids: offering.lecturerUids, assessmentPolicy: offering.assessmentPolicy } },
    };
  },

  'offerings.assignLecturers': async (input, ctx) => {
    const { batch, lecturerUids } = await db().runTransaction(async (tx) => {
      const batch = await loadBatch(tx, input.offeringId);
      const lecturers = await loadLecturers(tx, input.lecturerUids);
      const corrections = await tx.get(col('corrections').where('offeringId', '==', input.offeringId));
      // Results and corrections carry the assignment so the read rules can scope a lecturer.
      const lecturerUids = lecturers.map((l) => l.uid);
      writeBatch(tx, batch, { lecturerUids, lecturerNames: lecturers.map((l) => l.fullName), updatedAt: ctx.now }, () => ({ lecturerUids }));
      for (const correction of corrections.docs) tx.update(correction.ref, { lecturerUids });
      return { batch, lecturerUids };
    });
    return {
      data: {},
      audit: { targetType: 'offering', targetId: input.offeringId, summary: `Changed the lecturers of ${batch.offering.courseCode}.`, before: { lecturerUids: batch.offering.lecturerUids }, after: { lecturerUids } },
    };
  },

  'registrations.add': async (input, ctx) => {
    const studentIds = [...new Set(input.studentIds)];
    const counts = await db().runTransaction(async (tx) => {
      const offering = await need('offerings', input.offeringId, 'The course offering', tx);
      if (!canChangeRegistrations(offering.status)) throw conflict(REGISTRATION_LOCKED);
      const students = await loadMany('students', studentIds, tx);
      const existing = await loadMany('registrations', studentIds.map((s) => ids.result(offering.id, s)), tx);

      const problems = studentIds.filter((_, i) => students[i]?.status !== 'active');
      if (problems.length) throw invalid('Every student must have an active record.', problems);
      const added = students.filter((_, i) => !existing[i]);
      const enrollmentCount = offering.enrollmentCount + added.length;
      if (enrollmentCount > MAX_CLASS_SIZE) throw conflict(`A class cannot have more than ${MAX_CLASS_SIZE} students.`);

      for (const student of added) {
        if (!student) continue;
        tx.create(ref('registrations', ids.result(offering.id, student.id)), registrationDoc(offering, student, ctx.now));
        tx.create(ref('results', ids.result(offering.id, student.id)), resultDoc(offering, student, ctx.now));
      }
      tx.update(ref('offerings', offering.id), { enrollmentCount, updatedAt: ctx.now });
      return { added: added.length, skipped: studentIds.length - added.length, code: offering.courseCode };
    });
    const { code, ...data } = counts;
    return { data, audit: { targetType: 'offering', targetId: input.offeringId, summary: `Registered ${data.added} students for ${code}; ${data.skipped} were already registered.` } };
  },

  'registrations.remove': async (input, ctx) => {
    const id = ids.result(input.offeringId, input.studentId);
    const offering = await db().runTransaction(async (tx) => {
      const offering = await need('offerings', input.offeringId, 'The course offering', tx);
      if (!canChangeRegistrations(offering.status)) throw conflict(REGISTRATION_LOCKED);
      if (!(await load('registrations', id, tx))) throw notFound('The registration');
      tx.delete(ref('registrations', id));
      tx.delete(ref('results', id));
      tx.update(ref('offerings', offering.id), { enrollmentCount: offering.enrollmentCount - 1, updatedAt: ctx.now });
      return offering;
    });
    return { data: {}, audit: { targetType: 'offering', targetId: input.offeringId, summary: `Removed ${input.studentId} from ${offering.courseCode}.` } };
  },
};

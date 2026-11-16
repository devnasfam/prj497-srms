import { ids, type StudentDoc, type UserDoc } from '../../shared/models';
import { auth, db } from '../admin';
import { changes } from '../audit';
import { withNewAuthUser } from '../authUsers';
import { ApiError, conflict, invalid } from '../errors';
import { load, need, pool, ref } from '../store';
import type { Ctx, Handlers, Input } from '../types';

type Placement = Pick<StudentDoc, 'departmentId' | 'programmeId' | 'level'>;

async function assertPlacement({ departmentId, programmeId, level }: Placement): Promise<void> {
  const [, programme] = await Promise.all([need('departments', departmentId, 'The department'), need('programmes', programmeId, 'The programme')]);
  if (programme.departmentId !== departmentId) throw invalid('That programme does not belong to that department.');
  if (!programme.levels.includes(level)) throw invalid(`Level ${level} is not a level of ${programme.name}.`);
}

async function createStudent(input: Input<'students.create'>, ctx: Ctx): Promise<{ id: string; uid: string }> {
  const id = ids.student(input.regNo);
  if (!id) throw invalid('The registration number has no letters or digits.');
  await assertPlacement(input);
  if (input.admissionSessionId) await need('sessions', input.admissionSessionId, 'The admission session');
  // Checked before the Auth user exists, and again inside the transaction.
  const taken = () => conflict(`Registration number ${input.regNo} is already registered.`);
  if (await load('students', id)) throw taken();

  return withNewAuthUser(input.email, input.fullName, async (uid) => {
    const student: StudentDoc = {
      id, regNo: input.regNo, fullName: input.fullName, nameLower: input.fullName.toLowerCase(), email: input.email, userUid: uid,
      departmentId: input.departmentId, programmeId: input.programmeId, level: input.level, admissionSessionId: input.admissionSessionId,
      status: 'active', createdAt: ctx.now, updatedAt: ctx.now,
    };
    const user: UserDoc = {
      uid, fullName: input.fullName, email: input.email, role: 'student', status: 'active',
      studentId: id, staffNo: null, departmentId: input.departmentId, phone: null, createdAt: ctx.now, updatedAt: ctx.now,
    };
    await db().runTransaction(async (tx) => {
      if (await load('students', id, tx)) throw taken();
      tx.create(ref('students', id), student);
      tx.create(ref('users', uid), user);
    });
    return { id, uid };
  });
}

export const students: Handlers<'students.create' | 'students.update' | 'students.import'> = {
  'students.create': async (input, ctx) => {
    const data = await createStudent(input, ctx);
    return { data, audit: { targetType: 'student', targetId: data.id, summary: `Registered student ${input.fullName} (${input.regNo}).` } };
  },

  'students.update': async (input, ctx) => {
    await assertPlacement(input);
    const { id, ...fields } = input;
    const patch = { ...fields, nameLower: input.fullName.toLowerCase(), updatedAt: ctx.now };
    const before = await db().runTransaction(async (tx) => {
      const student = await need('students', id, 'The student', tx);
      tx.update(ref('students', id), patch);
      tx.update(ref('users', student.userUid), { fullName: input.fullName, departmentId: input.departmentId, updatedAt: ctx.now });
      return student;
    });
    await auth().updateUser(before.userUid, { displayName: input.fullName });
    return { data: {}, audit: { targetType: 'student', targetId: id, summary: `Updated the record of ${before.regNo}.`, ...changes(before, { ...before, ...patch }) } };
  },

  'students.import': async (input, ctx) => {
    const outcomes = await pool(input.rows, 5, async (row, index) => {
      try {
        await createStudent(row, ctx);
        return null;
      } catch (error) {
        if (!(error instanceof ApiError)) console.error(`[api] request ${ctx.requestId}: import row ${index + 1} failed:`, error);
        return { row: index + 1, regNo: row.regNo, error: error instanceof ApiError ? error.message : 'This record could not be created.' };
      }
    });
    const failed = outcomes.filter((outcome) => outcome !== null);
    const created = input.rows.length - failed.length;
    return { data: { created, failed }, audit: { targetType: 'students', targetId: 'import', summary: `Imported ${created} students; ${failed.length} rows failed.` } };
  },
};

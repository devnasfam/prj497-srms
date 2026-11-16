/** Student self-registration: the applicant's request, and the administrator's decision on it. */
import { ids, type SignupDoc } from '../../shared/models';
import { db } from '../admin';
import { studentAccount } from '../build';
import { conflict, invalid } from '../errors';
import { col, load, need, ref } from '../store';
import type { Handlers } from '../types';
import { assertPlacement } from './students';

const RECORD_EXISTS = 'A student record with this registration number already exists. Reject this request and ask the student to activate with the email on record.';

export const signups: Handlers<'signup.submit' | 'signups.decide'> = {
  // The pipeline has already established: verified email, no users document. ctx.actor is the applicant.
  'signup.submit': async (input, ctx) => {
    const { uid, email } = ctx.actor;
    const studentId = ids.student(input.regNo);
    if (!studentId) throw invalid('The registration number has no letters or digits.');

    // Advisory, for the administrator only: the decision re-checks the record inside its transaction.
    const [record, pending] = await Promise.all([
      load('students', studentId),
      col('signups').where('status', '==', 'pending').get(),
    ]);
    const regNoInUse = record !== null || pending.docs.some((doc) => doc.id !== uid && ids.student((doc.data() as SignupDoc).regNo) === studentId);

    await db().runTransaction(async (tx) => {
      const existing = await load('signups', uid, tx);
      if (existing?.status === 'approved') throw conflict('This account is already set up.');
      const signup: SignupDoc = {
        uid, fullName: input.fullName, email, regNo: input.regNo, status: 'pending', regNoInUse,
        decidedBy: null, decidedByName: null, decisionComment: null, decidedAt: null,
        createdAt: ctx.now, updatedAt: ctx.now,
      };
      tx.set(ref('signups', uid), signup);
    });
    // Always the same answer: nothing here says whether the number matches a record.
    return { data: {}, audit: { targetType: 'signup', targetId: uid, summary: `${input.fullName} requested registration as ${input.regNo}.` } };
  },

  'signups.decide': async (input, ctx) => {
    const decided = { decidedBy: ctx.actor.uid, decidedByName: ctx.actor.fullName, decisionComment: input.comment || null, decidedAt: ctx.now, updatedAt: ctx.now };
    const pendingOnly = (signup: SignupDoc) => {
      if (signup.status !== 'pending') throw conflict(`This request has already been ${signup.status}.`);
    };

    if (!input.approve) {
      if (input.comment.length < 5) throw invalid('Give the reason for rejecting, so the student knows what to correct.');
      const signup = await db().runTransaction(async (tx) => {
        const current = await need('signups', input.uid, 'The registration request', tx);
        pendingOnly(current);
        tx.update(ref('signups', input.uid), { ...decided, status: 'rejected' });
        return current;
      });
      return { data: { studentId: null }, audit: { targetType: 'signup', targetId: input.uid, summary: `Rejected the registration request of ${signup.fullName} (${signup.regNo}).`, reason: input.comment } };
    }

    const { departmentId, programmeId, level } = input;
    if (!departmentId || !programmeId || level === null) throw invalid('Choose the department, programme and level to approve this request.');
    await assertPlacement({ departmentId, programmeId, level });

    const student = await db().runTransaction(async (tx) => {
      const signup = await need('signups', input.uid, 'The registration request', tx);
      pendingOnly(signup);
      const account = studentAccount({ regNo: signup.regNo, fullName: signup.fullName, email: signup.email, departmentId, programmeId, level, admissionSessionId: null }, signup.uid, ctx.now);
      const [record, user] = await Promise.all([load('students', account.student.id, tx), load('users', signup.uid, tx)]);
      if (record) throw conflict(RECORD_EXISTS);
      if (user) throw conflict('This account is already set up.');
      tx.create(ref('students', account.student.id), account.student);
      tx.create(ref('users', signup.uid), account.user);
      tx.update(ref('signups', input.uid), { ...decided, status: 'approved', regNoInUse: false });
      return account.student;
    });
    return {
      data: { studentId: student.id },
      audit: { targetType: 'student', targetId: student.id, summary: `Approved the registration request of ${student.fullName} (${student.regNo}).`, reason: input.comment },
    };
  },
};

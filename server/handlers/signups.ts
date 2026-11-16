/** Self-registration (students, lecturers, examination officers): the applicant's request, and the administrator's decision on it. */
import { ids, ROLE_LABEL, type SignupDoc, type SignupRole } from '../../shared/models';
import { db } from '../admin';
import { staffUser, studentAccount } from '../build';
import { conflict, invalid } from '../errors';
import { col, load, need, ref } from '../store';
import type { Handlers } from '../types';
import { assertPlacement } from './students';

const RECORD_EXISTS = 'A student record with this registration number already exists. Reject this request and ask the student to activate with the email on record.';

const requestedRoleOf = (signup: SignupDoc): SignupRole => signup.requestedRole ?? 'student';
const numberOf = (signup: SignupDoc): string => (requestedRoleOf(signup) === 'student' ? signup.regNo : (signup.staffNo ?? 'no staff number'));

export const signups: Handlers<'signup.submit' | 'signups.decide'> = {
  // The pipeline has already established: verified email, no users document. ctx.actor is the applicant.
  'signup.submit': async (input, ctx) => {
    const { uid, email } = ctx.actor;
    const requestedRole = input.role;
    const isStudent = requestedRole === 'student';
    const regNo = isStudent ? (input.regNo ?? '') : '';
    const staffNo = isStudent ? null : (input.staffNo ?? null);
    const studentId = isStudent ? ids.student(regNo) : '';
    if (isStudent && !studentId) throw invalid('The registration number has no letters or digits.');

    // Advisory, for the administrator only: the decision re-checks the record inside its transaction.
    let regNoInUse = false;
    if (isStudent) {
      const [record, pending] = await Promise.all([
        load('students', studentId),
        col('signups').where('status', '==', 'pending').get(),
      ]);
      regNoInUse = record !== null || pending.docs.some((doc) => {
        const other = doc.data() as SignupDoc;
        return doc.id !== uid && requestedRoleOf(other) === 'student' && ids.student(other.regNo) === studentId;
      });
    }

    await db().runTransaction(async (tx) => {
      const existing = await load('signups', uid, tx);
      if (existing?.status === 'approved') throw conflict('This account is already set up.');
      const signup: SignupDoc = {
        uid, fullName: input.fullName, email, requestedRole, regNo, staffNo, status: 'pending', regNoInUse,
        decidedBy: null, decidedByName: null, decisionComment: null, decidedAt: null,
        createdAt: ctx.now, updatedAt: ctx.now,
      };
      tx.set(ref('signups', uid), signup);
    });
    // Always the same answer: nothing here says whether the number matches a record.
    const summary = isStudent ? `${input.fullName} requested registration as ${regNo}.` : `${input.fullName} requested ${ROLE_LABEL[requestedRole]} access (staff number ${staffNo}).`;
    return { data: {}, audit: { targetType: 'signup', targetId: uid, summary } };
  },

  'signups.decide': async (input, ctx) => {
    const decided = { decidedBy: ctx.actor.uid, decidedByName: ctx.actor.fullName, decisionComment: input.comment || null, decidedAt: ctx.now, updatedAt: ctx.now };
    const pendingOnly = (signup: SignupDoc) => {
      if (signup.status !== 'pending') throw conflict(`This request has already been ${signup.status}.`);
    };

    if (!input.approve) {
      if (input.comment.length < 5) throw invalid('Give the reason for rejecting, so the applicant knows what to correct.');
      const signup = await db().runTransaction(async (tx) => {
        const current = await need('signups', input.uid, 'The registration request', tx);
        pendingOnly(current);
        tx.update(ref('signups', input.uid), { ...decided, status: 'rejected' });
        return current;
      });
      return { data: { studentId: null }, audit: { targetType: 'signup', targetId: input.uid, summary: `Rejected the registration request of ${signup.fullName} (${numberOf(signup)}).`, reason: input.comment } };
    }

    // The role is settled before the transaction so the placement can be checked outside it; the transaction refuses if the request changed meanwhile.
    const requested = await need('signups', input.uid, 'The registration request');
    pendingOnly(requested);
    const grantedRole = input.role ?? requestedRoleOf(requested);
    const { departmentId, programmeId, level } = input;

    if (grantedRole !== 'student') {
      if (departmentId) await need('departments', departmentId, 'The department');
      const user = await db().runTransaction(async (tx) => {
        const signup = await need('signups', input.uid, 'The registration request', tx);
        pendingOnly(signup);
        if (!signup.staffNo) throw invalid('This request has no staff number. Reject it and ask the applicant to send it again with one.');
        const [existing, sameNumber] = await Promise.all([
          load('users', signup.uid, tx),
          tx.get(col('users').where('staffNo', '==', signup.staffNo).limit(1)),
        ]);
        if (existing) throw conflict('This account is already set up.');
        if (!sameNumber.empty) throw conflict(`Staff number ${signup.staffNo} is already in use.`);
        const account = staffUser({ fullName: signup.fullName, email: signup.email, role: grantedRole, staffNo: signup.staffNo, departmentId: departmentId ?? null }, signup.uid, ctx.now);
        tx.create(ref('users', signup.uid), account);
        tx.update(ref('signups', input.uid), { ...decided, status: 'approved', regNoInUse: false });
        return account;
      });
      return {
        data: { studentId: null },
        audit: {
          targetType: 'user', targetId: user.uid, reason: input.comment, after: { role: grantedRole, staffNo: user.staffNo },
          summary: `Approved the registration request of ${user.fullName} (${user.staffNo}) as ${ROLE_LABEL[grantedRole]}.`,
        },
      };
    }

    if (!departmentId || !programmeId || level === null) throw invalid('Choose the department, programme and level to approve this request.');
    await assertPlacement({ departmentId, programmeId, level });

    const student = await db().runTransaction(async (tx) => {
      const signup = await need('signups', input.uid, 'The registration request', tx);
      pendingOnly(signup);
      if (!ids.student(signup.regNo)) throw invalid('This request has no registration number. Reject it and ask the applicant to send it again with one.');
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
      audit: {
        targetType: 'student', targetId: student.id, reason: input.comment, after: { role: 'student' },
        summary: `Approved the registration request of ${student.fullName} (${student.regNo}) as ${ROLE_LABEL.student}.`,
      },
    };
  },
};

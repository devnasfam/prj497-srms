/**
 * Integration tests for the action handler, against the Auth and Firestore
 * emulators (npm run test:integration). No mocks: every call goes through
 * `handle` with a real emulator ID token.
 *
 * Config owner: this is deliberately ONE file. It clears the shared emulators,
 * so any further file here must not run in parallel with it (fileParallelism: false).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ActionName, ApiResponse } from '../../shared/actions';
import type { OfferingDoc, ResultDoc, SignupDoc, StudentDoc, SummaryDoc, UserDoc } from '../../shared/models';
import { auth, db, projectId } from '../../server/admin';
import { handle } from '../../server/app';

const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PASSWORD = `pw-${Math.random().toString(36).slice(2)}-${Date.now()}`;

type Failure = Extract<ApiResponse<unknown>, { ok: false }>['error'];

async function signIn(email: string): Promise<string> {
  const response = await fetch(`http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  });
  const body = (await response.json()) as { idToken?: string };
  if (!body.idToken) throw new Error(`Could not sign in ${email}`);
  return body.idToken;
}

/** A self-registered account as the browser leaves it: a Firebase user with a password and no users document. */
async function applicant(email: string, emailVerified: boolean): Promise<{ uid: string; token: string }> {
  const { uid } = await auth().createUser({ email, password: PASSWORD, emailVerified, displayName: 'Self Registered' });
  return { uid, token: await signIn(email) };
}

const post = (token: string | null, action: ActionName, input: unknown) =>
  handle({ method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: { action, input } });

/** The action must succeed; returns its data. */
async function ok<T = Record<string, unknown>>(token: string, action: ActionName, input: unknown): Promise<T> {
  const { body } = await post(token, action, input);
  if (!body.ok) throw new Error(`${action} failed: ${body.error.code} ${body.error.message} ${body.error.details?.join(' | ') ?? ''}`);
  return body.data as T;
}

/** The action must be refused with exactly this code; returns the error. */
async function refused(token: string | null, action: ActionName, input: unknown, code: Failure['code'], status: number): Promise<Failure> {
  const result = await post(token, action, input);
  expect(result.body.ok).toBe(false);
  if (result.body.ok) throw new Error('unreachable');
  expect(result.body.error.code).toBe(code);
  expect(result.status).toBe(status);
  return result.body.error;
}

const offering = async (id: string) => (await db().doc(`offerings/${id}`).get()).data() as OfferingDoc;
const result = async (id: string) => (await db().doc(`results/${id}`).get()).data() as ResultDoc;
const summary = async (id: string) => (await db().doc(`summaries/${id}`).get()).data() as SummaryDoc;
const snapshotOf = async (offeringId: string) => JSON.stringify([await offering(offeringId), (await db().collection('results').where('offeringId', '==', offeringId).get()).docs.map((d) => d.data())]);

const A = 'csc-101_2024-2025_1';
const B = 'csc-102_2024-2025_2';
const S1 = 'da-001';
const S2 = 'da-002';
const S3 = 'da-003';
const tokens = { admin: '', lecturer: '', other: '', officer: '', student: '' };

beforeAll(async () => {
  if (!AUTH_HOST || !FIRESTORE_HOST) throw new Error('Run through npm run test:integration: the emulators are required.');
  await fetch(`http://${FIRESTORE_HOST}/emulator/v1/projects/${projectId()}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://${AUTH_HOST}/emulator/v1/projects/${projectId()}/accounts`, { method: 'DELETE' });

  // The first administrator exists before the API does (scripts/bootstrap-admin.ts in real use).
  const { uid } = await auth().createUser({ email: 'admin@test.example', password: PASSWORD });
  const admin: UserDoc = { uid, fullName: 'Test Admin', email: 'admin@test.example', role: 'admin', status: 'active', studentId: null, staffNo: null, departmentId: null, phone: null, createdAt: 1, updatedAt: 1 };
  await db().doc(`users/${uid}`).set(admin);
  tokens.admin = await signIn(admin.email);
}, 60_000);

describe('result lifecycle', () => {
  it('administrator sets up the institution, people, courses and offerings', async () => {
    const t = tokens.admin;
    await ok(t, 'settings.update', {
      name: 'Test Academy', abbreviation: 'TA', isDemo: true, structure: 'tertiary', repeatPolicy: 'all_attempts',
      assessmentPolicy: { caMax: 30, examMax: 70 },
      gradingScheme: { name: 'Five point', passMark: 40, gpaEnabled: true, bands: [
        { min: 70, max: 100, grade: 'A', point: 5 }, { min: 60, max: 69, grade: 'B', point: 4 }, { min: 50, max: 59, grade: 'C', point: 3 },
        { min: 45, max: 49, grade: 'D', point: 2 }, { min: 40, max: 44, grade: 'E', point: 1 }, { min: 0, max: 39, grade: 'F', point: 0 },
      ] },
    });
    expect(await ok(t, 'departments.save', { id: null, name: 'Computer Science', code: 'CSC' })).toEqual({ id: 'csc' });
    await ok(t, 'programmes.save', { id: null, name: 'B.Sc. Computer Science', code: 'BSC-CSC', departmentId: 'csc', type: 'Degree', levels: [100, 200] });
    await ok(t, 'sessions.save', { id: null, name: '2024/2025', startDate: '2024-09-01', endDate: '2025-07-31', status: 'active' });
    await ok(t, 'semesters.save', { sessionId: '2024-2025', number: 1, startDate: '2024-09-01', endDate: '2025-01-31', status: 'completed' });
    await ok(t, 'semesters.save', { sessionId: '2024-2025', number: 2, startDate: '2025-02-10', endDate: '2025-07-31', status: 'active' });
    await ok(t, 'semesters.setCurrent', { semesterId: '2024-2025_2' });
    const course = { id: null, departmentId: 'csc', programmeId: null, level: 100, classification: 'core', active: true };
    await ok(t, 'courses.save', { ...course, code: 'CSC 101', title: 'Introduction to Computing', units: 3 });
    await ok(t, 'courses.save', { ...course, code: 'CSC 102', title: 'Programming', units: 2 });
    await refused(t, 'courses.save', { ...course, code: 'csc-101', title: 'Duplicate', units: 3 }, 'conflict', 409);

    const staff = async (key: 'lecturer' | 'other' | 'officer', role: string, staffNo: string) => {
      const email = `${key}@test.example`;
      const created = await ok<{ uid: string; setupLink: string }>(t, 'users.create', { fullName: `Test ${key}`, email, role, staffNo, departmentId: 'csc' });
      expect(created.setupLink).toMatch(/^http:\/\/localhost:5173\/auth\/action\?mode=resetPassword&oobCode=.+/);
      await auth().updateUser(created.uid, { password: PASSWORD });
      tokens[key] = await signIn(email);
      return created.uid;
    };
    const lecturerUid = await staff('lecturer', 'lecturer', 'L1');
    await staff('other', 'lecturer', 'L2');
    await staff('officer', 'exam_officer', 'E1');

    const student = { departmentId: 'csc', programmeId: 'bsc-csc', level: 100, admissionSessionId: '2024-2025' };
    const first = await ok<{ id: string; uid: string }>(t, 'students.create', { ...student, regNo: 'DA/001', fullName: 'Student One', email: 's1@test.example' });
    expect(first.id).toBe(S1);
    await refused(t, 'students.create', { ...student, regNo: 'da-001', fullName: 'Copy', email: 'copy@test.example' }, 'conflict', 409);
    await expect(auth().getUserByEmail('copy@test.example')).rejects.toThrow(); // no orphan Auth user
    const imported = await ok<{ created: number; failed: unknown[] }>(t, 'students.import', { rows: [
      { ...student, regNo: 'DA/002', fullName: 'Student Two', email: 's2@test.example' },
      { ...student, regNo: 'DA/003', fullName: 'Student Three', email: 's3@test.example' },
      { ...student, regNo: 'DA/001', fullName: 'Again', email: 'again@test.example' },
    ] });
    expect(imported.created).toBe(2);
    expect(imported.failed).toHaveLength(1);
    await auth().updateUser(first.uid, { password: PASSWORD });
    tokens.student = await signIn('s1@test.example');

    expect(await ok(t, 'offerings.create', { courseId: 'csc-101', semesterId: '2024-2025_1', lecturerUids: [lecturerUid], assessmentPolicy: null })).toEqual({ id: A });
    await ok(t, 'offerings.create', { courseId: 'csc-102', semesterId: '2024-2025_2', lecturerUids: [lecturerUid], assessmentPolicy: null });
    await refused(t, 'offerings.create', { courseId: 'csc-101', semesterId: '2024-2025_1', lecturerUids: [lecturerUid], assessmentPolicy: null }, 'conflict', 409);
    expect(await ok(t, 'registrations.add', { offeringId: A, studentIds: [S1, S2, S3] })).toEqual({ added: 3, skipped: 0 });
    expect(await ok(t, 'registrations.add', { offeringId: A, studentIds: [S1] })).toEqual({ added: 0, skipped: 1 });
    await ok(t, 'registrations.add', { offeringId: B, studentIds: [S1, S2] });
    expect((await offering(A)).enrollmentCount).toBe(3);
  }, 60_000);

  it('refuses callers without the right identity, role or assignment, and changes nothing', async () => {
    const before = await snapshotOf(A);
    const rows = [{ studentId: S1, ca: 25, exam: 50, remark: 'none' }];
    await refused(null, 'results.saveDraft', { offeringId: A, rows }, 'unauthenticated', 401);
    await refused('not.a.token', 'results.saveDraft', { offeringId: A, rows }, 'unauthenticated', 401);
    await refused(tokens.student, 'results.saveDraft', { offeringId: A, rows }, 'forbidden', 403);
    await refused(tokens.other, 'results.saveDraft', { offeringId: A, rows }, 'forbidden', 403); // a lecturer, but not assigned
    await refused(tokens.lecturer, 'results.approve', { offeringId: A, comment: '' }, 'forbidden', 403);
    await refused(tokens.officer, 'results.publish', { offeringId: A }, 'forbidden', 403);
    await refused(tokens.admin, 'results.publish', { offeringId: A }, 'conflict', 409); // not approved yet
    // Client totals are never accepted, and a score above the policy maximum is refused.
    await refused(tokens.lecturer, 'results.saveDraft', { offeringId: A, rows: [{ ...rows[0], total: 100 }] }, 'invalid_input', 400);
    await refused(tokens.lecturer, 'results.saveDraft', { offeringId: A, rows: [{ ...rows[0], ca: 31 }] }, 'invalid_input', 400);
    expect(await snapshotOf(A)).toBe(before);
  });

  it('moves a batch from draft to published, through a return and a resubmission', async () => {
    const { lecturer, officer, admin } = tokens;
    expect(await ok(lecturer, 'results.saveDraft', { offeringId: A, rows: [
      { studentId: S1, ca: 25, exam: 50, remark: 'none' }, { studentId: S2, ca: 10, exam: 25, remark: 'none' },
    ] })).toEqual({ saved: 2 });
    expect(await result(`${A}_${S1}`)).toMatchObject({ total: 75, grade: 'A', point: 5, passed: true, status: 'draft', published: false });

    // Student Three has no score yet: submission is refused and names the row.
    const before = await snapshotOf(A);
    const missing = await refused(lecturer, 'results.submit', { offeringId: A }, 'invalid_input', 400);
    expect(missing.details).toEqual(['DA/003: the score is missing.']);
    expect(await snapshotOf(A)).toBe(before);

    await ok(lecturer, 'results.saveDraft', { offeringId: A, rows: [{ studentId: S3, ca: null, exam: null, remark: 'absent' }] });
    // Two submissions at once: exactly one wins, and the version moves once.
    const race = await Promise.all([post(lecturer, 'results.submit', { offeringId: A }), post(lecturer, 'results.submit', { offeringId: A })]);
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await offering(A)).toMatchObject({ status: 'submitted', version: 1, stats: { count: 3, scored: 2, remarked: 1, missing: 0, sum: 110, average: 55, passed: 1, failed: 1 } });

    // Locked: the lecturer cannot edit after submitting, and registrations are closed.
    const locked = await snapshotOf(A);
    await refused(lecturer, 'results.saveDraft', { offeringId: A, rows: [{ studentId: S2, ca: 15, exam: 30, remark: 'none' }] }, 'conflict', 409);
    await refused(admin, 'registrations.remove', { offeringId: A, studentId: S3 }, 'conflict', 409);
    expect(await snapshotOf(A)).toBe(locked);

    await ok(officer, 'results.startReview', { offeringId: A });
    await ok(officer, 'results.return', { offeringId: A, comment: 'Check the score for DA/002.' });
    expect(await offering(A)).toMatchObject({ status: 'returned', reviewComment: 'Check the score for DA/002.' });
    expect((await result(`${A}_${S2}`)).status).toBe('returned');

    await ok(lecturer, 'results.saveDraft', { offeringId: A, rows: [{ studentId: S2, ca: 15, exam: 30, remark: 'none' }] });
    await ok(lecturer, 'results.submit', { offeringId: A });
    expect(await offering(A)).toMatchObject({ status: 'submitted', version: 2 });
    await ok(officer, 'results.startReview', { offeringId: A });
    await ok(officer, 'results.approve', { offeringId: A, comment: '' });
    await ok(admin, 'results.publish', { offeringId: A });

    expect(await offering(A)).toMatchObject({
      status: 'published', version: 2,
      stats: { count: 3, scored: 2, remarked: 1, sum: 120, average: 60, highest: 75, lowest: 45, passed: 2, failed: 0, passRate: 100, gradeDistribution: { A: 1, B: 0, C: 0, D: 1, E: 0, F: 0 } },
    });
    expect(await result(`${A}_${S2}`)).toMatchObject({ total: 45, grade: 'D', point: 2, status: 'published', published: true, version: 1 });
    // By hand: S1 75 = A (5) x 3 units = 15 quality points; S2 45 = D (2) x 3 = 6; S3 absent carries no units.
    expect(await summary(`${S1}_2024-2025_1`)).toMatchObject({ courses: 1, unitsAttempted: 3, unitsPassed: 3, qualityPoints: 15, gpa: 5, cgpa: 5, averageScore: 75 });
    expect(await summary(`${S2}_2024-2025_1`)).toMatchObject({ unitsAttempted: 3, qualityPoints: 6, gpa: 2, cgpa: 2 });
    expect(await summary(`${S3}_2024-2025_1`)).toMatchObject({ courses: 1, unitsAttempted: 0, gpa: null, cgpa: null, averageScore: null });

    // Publishing again changes nothing.
    const published = await snapshotOf(A);
    await ok(admin, 'results.publish', { offeringId: A });
    expect(await snapshotOf(A)).toBe(published);
  }, 60_000);

  it('computes CGPA across semesters and applies an approved correction exactly', async () => {
    const { lecturer, officer, admin } = tokens;
    // A correction needs a published result.
    await refused(lecturer, 'corrections.request', { resultId: `${B}_${S2}`, ca: 20, exam: 40, remark: 'none', reason: 'Not yet published.' }, 'conflict', 409);

    await ok(lecturer, 'results.saveDraft', { offeringId: B, rows: [{ studentId: S1, ca: 20, exam: 40, remark: 'none' }, { studentId: S2, ca: 12, exam: 20, remark: 'none' }] });
    await ok(lecturer, 'results.submit', { offeringId: B });
    await ok(officer, 'results.startReview', { offeringId: B });
    await ok(officer, 'results.approve', { offeringId: B, comment: 'Checked.' });
    await ok(admin, 'results.publish', { offeringId: B });
    // S1: 60 = B (4) x 2 units = 8; cumulative (15 + 8) / (3 + 2) = 4.6. S2: 32 = F (0); cumulative 6 / 5 = 1.2.
    expect(await summary(`${S1}_2024-2025_2`)).toMatchObject({ gpa: 4, unitsAttempted: 2, cumulativeUnits: 5, cumulativeQualityPoints: 23, cgpa: 4.6 });
    expect(await summary(`${S2}_2024-2025_2`)).toMatchObject({ gpa: 0, unitsPassed: 0, cumulativeUnits: 5, cumulativeUnitsPassed: 3, cumulativeQualityPoints: 6, cgpa: 1.2 });

    const resultId = `${A}_${S2}`;
    const { id } = await ok<{ id: string }>(lecturer, 'corrections.request', { resultId, ca: 20, exam: 40, remark: 'none', reason: 'Exam script re-marked after an appeal.' });
    await refused(lecturer, 'corrections.request', { resultId, ca: 21, exam: 40, remark: 'none', reason: 'A second request while one is pending.' }, 'conflict', 409);
    await refused(lecturer, 'corrections.decide', { correctionId: id, approve: true, comment: '' }, 'forbidden', 403);
    expect((await result(resultId)).total).toBe(45);
    await ok(officer, 'corrections.decide', { correctionId: id, approve: true, comment: 'Confirmed.' });

    expect(await result(resultId)).toMatchObject({ ca: 20, exam: 40, total: 60, grade: 'B', point: 4, version: 2, published: true });
    const revision = (await db().doc(`results/${resultId}/revisions/1`).get()).data();
    expect(revision).toMatchObject({ version: 1, ca: 15, exam: 30, total: 45, grade: 'D', point: 2, correctionId: id });
    expect((await offering(A)).stats).toMatchObject({ sum: 135, average: 67.5, lowest: 60, gradeDistribution: { A: 1, B: 1, D: 0 } });
    // S2 semester 1 is now B (4) x 3 = 12: GPA 4; cumulative 12 / 5 = 2.4.
    expect(await summary(`${S2}_2024-2025_1`)).toMatchObject({ qualityPoints: 12, gpa: 4, cgpa: 4 });
    expect(await summary(`${S2}_2024-2025_2`)).toMatchObject({ cumulativeQualityPoints: 12, cgpa: 2.4 });

    const audit = await db().collection('auditLogs').where('action', '==', 'results.return').get();
    expect(audit.docs.map((d) => d.data())).toMatchObject([{ scope: 'results', targetId: A, reason: 'Check the score for DA/002.', actorRole: 'exam_officer' }]);
  }, 60_000);

  it('refuses a suspended account at once, on its still-valid token, and protects the administrator', async () => {
    const lecturerUid = (await auth().getUserByEmail('other@test.example')).uid;
    const adminUid = (await auth().getUserByEmail('admin@test.example')).uid;
    await ok(tokens.admin, 'profile.update', { phone: '+234 800 000 0000' });
    await ok(tokens.other, 'profile.update', { phone: '0800' });
    await ok(tokens.admin, 'users.setStatus', { uid: lecturerUid, status: 'suspended', reason: 'Test.' });
    await refused(tokens.other, 'profile.update', { phone: '0900' }, 'account_inactive', 403);
    expect((await db().doc(`users/${lecturerUid}`).get()).data()).toMatchObject({ status: 'suspended', phone: '0800' });
    expect((await auth().getUser(lecturerUid)).disabled).toBe(true);

    await refused(tokens.admin, 'users.setStatus', { uid: adminUid, status: 'suspended', reason: '' }, 'forbidden', 403);
    await refused(tokens.student, 'users.setRole', { uid: lecturerUid, role: 'admin', reason: '' }, 'forbidden', 403);
    expect((await db().doc(`users/${adminUid}`).get()).data()).toMatchObject({ status: 'active', role: 'admin' });
  });
});

describe('student self-registration', () => {
  const signup = async (uid: string) => (await db().doc(`signups/${uid}`).get()).data() as SignupDoc | undefined;
  const placement = { departmentId: 'csc', programmeId: 'bsc-csc', level: 100 };
  const reject = { approve: false, departmentId: null, programmeId: null, level: null };
  const people = { unverified: { uid: '', token: '' }, fresh: { uid: '', token: '' }, twin: { uid: '', token: '' }, taken: { uid: '', token: '' } };

  beforeAll(async () => {
    people.unverified = await applicant('unverified@test.example', false);
    people.fresh = await applicant('fresh@test.example', true);
    people.twin = await applicant('twin@test.example', true);
    people.taken = await applicant('taken@test.example', true);
  });

  it('refuses a caller whose email is not verified, and writes nothing', async () => {
    const error = await refused(people.unverified.token, 'signup.submit', { fullName: 'Not Verified', regNo: 'DA/100' }, 'forbidden', 403);
    expect(error.message).toBe('Verify your email first.');
    await refused(null, 'signup.submit', { fullName: 'Nobody', regNo: 'DA/100' }, 'unauthenticated', 401);
    expect(await signup(people.unverified.uid)).toBeUndefined();
  });

  it('a verified caller submits a pending request, with the email taken from the token', async () => {
    await refused(people.fresh.token, 'signup.submit', { fullName: 'Fresh Student', regNo: 'DA/100', email: 'someone-else@test.example' }, 'invalid_input', 400);
    await refused(people.fresh.token, 'signup.submit', { fullName: 'Fresh Student', regNo: 'DA/100', role: 'admin' }, 'invalid_input', 400);
    expect(await ok(people.fresh.token, 'signup.submit', { fullName: '  Fresh Student ', regNo: ' DA/100 ' })).toEqual({});
    expect(await signup(people.fresh.uid)).toMatchObject({
      uid: people.fresh.uid, fullName: 'Fresh Student', email: 'fresh@test.example', regNo: 'DA/100', status: 'pending', regNoInUse: false,
      decidedBy: null, decisionComment: null,
    });
    // No record and no role came with it.
    expect((await db().doc(`users/${people.fresh.uid}`).get()).exists).toBe(false);
    const audit = await db().collection('auditLogs').where('action', '==', 'signup.submit').get();
    expect(audit.docs.map((d) => d.data())).toMatchObject([{ scope: 'accounts', actorUid: people.fresh.uid, targetId: people.fresh.uid }]);
  });

  it('flags a registration number that is already in use, and answers exactly as it does for a free one', async () => {
    // Same number as another pending request, written differently.
    expect(await ok(people.twin.token, 'signup.submit', { fullName: 'Twin Student', regNo: 'da-100' })).toEqual({});
    expect(await signup(people.twin.uid)).toMatchObject({ status: 'pending', regNoInUse: true });
    // Same number as an existing student record: the same empty answer.
    expect(await ok(people.taken.token, 'signup.submit', { fullName: 'Taken Student', regNo: 'DA/001' })).toEqual({});
    expect(await signup(people.taken.uid)).toMatchObject({ status: 'pending', regNoInUse: true });
  });

  it('only an administrator decides, and the applicant cannot approve itself', async () => {
    const approve = { uid: people.fresh.uid, approve: true, ...placement, comment: '' };
    await refused(people.fresh.token, 'signups.decide', approve, 'forbidden', 403);
    await refused(tokens.lecturer, 'signups.decide', approve, 'forbidden', 403);
    await refused(tokens.officer, 'signups.decide', approve, 'forbidden', 403);
    await refused(tokens.student, 'signups.decide', approve, 'forbidden', 403);
    expect(await signup(people.fresh.uid)).toMatchObject({ status: 'pending' });
    expect((await db().doc(`users/${people.fresh.uid}`).get()).exists).toBe(false);
  });

  it('a rejection needs a comment, and the applicant may correct and resubmit', async () => {
    await refused(tokens.admin, 'signups.decide', { uid: people.twin.uid, ...reject, comment: '' }, 'invalid_input', 400);
    await refused(tokens.admin, 'signups.decide', { uid: people.twin.uid, ...reject, comment: 'no' }, 'invalid_input', 400);
    expect(await signup(people.twin.uid)).toMatchObject({ status: 'pending' });

    expect(await ok(tokens.admin, 'signups.decide', { uid: people.twin.uid, ...reject, comment: 'That number belongs to someone else.' })).toEqual({ studentId: null });
    expect(await signup(people.twin.uid)).toMatchObject({ status: 'rejected', decisionComment: 'That number belongs to someone else.', decidedByName: 'Test Admin' });
    await refused(tokens.admin, 'signups.decide', { uid: people.twin.uid, ...reject, comment: 'Twice is once too many.' }, 'conflict', 409);

    await ok(people.twin.token, 'signup.submit', { fullName: 'Twin Student', regNo: 'DA/101' });
    expect(await signup(people.twin.uid)).toMatchObject({ status: 'pending', regNo: 'DA/101', regNoInUse: false, decisionComment: null, decidedBy: null });
  });

  it('an approval needs a real placement', async () => {
    const base = { uid: people.fresh.uid, approve: true, comment: '' };
    await refused(tokens.admin, 'signups.decide', { ...base, departmentId: null, programmeId: null, level: null }, 'invalid_input', 400);
    await refused(tokens.admin, 'signups.decide', { ...base, ...placement, programmeId: 'no-such-programme' }, 'not_found', 404);
    await refused(tokens.admin, 'signups.decide', { ...base, ...placement, uid: 'no-such-request' }, 'not_found', 404);
    expect(await signup(people.fresh.uid)).toMatchObject({ status: 'pending' });
  });

  it('approval creates the student record and the account together, and the new student can act as one', async () => {
    const { uid, token } = people.fresh;
    expect(await ok(tokens.admin, 'signups.decide', { uid, approve: true, ...placement, comment: '' })).toEqual({ studentId: 'da-100' });

    const student = (await db().doc('students/da-100').get()).data() as StudentDoc;
    expect(student).toMatchObject({ id: 'da-100', regNo: 'DA/100', fullName: 'Fresh Student', nameLower: 'fresh student', email: 'fresh@test.example', userUid: uid, ...placement, admissionSessionId: null, status: 'active' });
    const created = (await db().doc('students/da-001').get()).data() as StudentDoc;
    expect(Object.keys(student).sort()).toEqual(Object.keys(created).sort()); // the same shape students.create builds
    expect((await db().doc(`users/${uid}`).get()).data()).toMatchObject({ uid, role: 'student', status: 'active', studentId: 'da-100', staffNo: null, departmentId: 'csc' });
    expect(await signup(uid)).toMatchObject({ status: 'approved', decidedByName: 'Test Admin' });

    // The same token now belongs to a student: own profile yes, anything of staff no.
    await ok(token, 'profile.update', { phone: '0801 000 0000' });
    await refused(token, 'students.create', { ...placement, admissionSessionId: null, regNo: 'DA/500', fullName: 'X', email: 'x@test.example' }, 'forbidden', 403);
    await refused(token, 'users.setRole', { uid, role: 'admin', reason: '' }, 'forbidden', 403);
    await refused(token, 'signups.decide', { uid: people.twin.uid, approve: true, ...placement, comment: '' }, 'forbidden', 403);
    await refused(token, 'results.saveDraft', { offeringId: A, rows: [{ studentId: 'da-100', ca: 30, exam: 70, remark: 'none' }] }, 'forbidden', 403);
    await refused(token, 'results.publish', { offeringId: A }, 'forbidden', 403);
    await refused(token, 'settings.update', {}, 'forbidden', 403);
    expect((await db().doc(`users/${uid}`).get()).data()).toMatchObject({ role: 'student', phone: '0801 000 0000' });

    // Decided once: neither the administrator nor the student can run it again.
    await refused(tokens.admin, 'signups.decide', { uid, approve: true, ...placement, comment: '' }, 'conflict', 409);
    const again = await refused(token, 'signup.submit', { fullName: 'Fresh Student', regNo: 'DA/777' }, 'conflict', 409);
    expect(again.message).toBe('This account is already set up.');
    expect(await signup(uid)).toMatchObject({ status: 'approved', regNo: 'DA/100' });
  });

  it('refuses to approve a request whose registration number already has a record', async () => {
    const { uid } = people.taken;
    const error = await refused(tokens.admin, 'signups.decide', { uid, approve: true, ...placement, comment: '' }, 'conflict', 409);
    expect(error.message).toBe('A student record with this registration number already exists. Reject this request and ask the student to activate with the email on record.');
    expect(await signup(uid)).toMatchObject({ status: 'pending' });
    expect((await db().doc(`users/${uid}`).get()).exists).toBe(false);
    expect((await db().doc('students/da-001').get()).data()).toMatchObject({ fullName: 'Student One', email: 's1@test.example' }); // untouched
  });

  it('an account that already has a users document cannot submit a request', async () => {
    for (const token of [tokens.admin, tokens.lecturer, tokens.student]) {
      const error = await refused(token, 'signup.submit', { fullName: 'Already Here', regNo: 'DA/900' }, 'conflict', 409);
      expect(error.message).toBe('This account is already set up.');
    }
    expect((await db().collection('signups').where('regNo', '==', 'DA/900').get()).empty).toBe(true);
  });

  it('an account with no record can call nothing but signup.submit', async () => {
    const { token } = people.twin; // verified, pending, no users document
    await refused(token, 'profile.update', { phone: '0800' }, 'forbidden', 403);
    await refused(token, 'students.create', { ...placement, admissionSessionId: null, regNo: 'DA/501', fullName: 'X', email: 'y@test.example' }, 'forbidden', 403);
    await refused(token, 'users.create', { fullName: 'X', email: 'z@test.example', role: 'lecturer', staffNo: 'Z1', departmentId: null }, 'forbidden', 403);
    await refused(token, 'results.publish', { offeringId: A }, 'forbidden', 403);
    await refused(token, 'signups.decide', { uid: people.twin.uid, approve: true, ...placement, comment: '' }, 'forbidden', 403);
    expect((await db().doc(`users/${people.twin.uid}`).get()).exists).toBe(false);
  });
});

/**
 * Deterministic synthetic demonstration data (fixed-seed PRNG). Every person is fictional.
 *   DEMO_PASSWORD=... npm run seed            (emulators)
 *   ... npm run seed -- --project-confirm <projectId>   (a real project; must match the credential)
 * Every computed value comes from the same shared functions the server uses.
 */
import type { ActionName } from '../shared/actions';
import type { ScoreEntry } from '../shared/grading';
import {
  COLLECTIONS, ids, SETTINGS_DOC,
  type CorrectionDoc, type CourseDoc, type DepartmentDoc, type OfferingDoc, type ProgrammeDoc, type ResultDoc, type ResultRevisionDoc,
  type Role, type SemesterDoc, type StudentDoc, type UserDoc,
} from '../shared/models';
import type { BatchStatus } from '../shared/workflow';
import { auth, db, projectId, usingEmulators } from '../server/admin';
import { auditDoc } from '../server/audit';
import { batchStats, defaultSettings, offeringDoc, registrationDoc, resultDoc, scoreFields, scoreSnapshot, semesterDoc, sessionDoc, summaryDocs } from '../server/build';
import { loadLocalEnv } from '../server/env';

loadLocalEnv();
const confirmIndex = process.argv.indexOf('--project-confirm');
if (!usingEmulators() && (confirmIndex < 0 || process.argv[confirmIndex + 1] !== projectId())) {
  console.error(`Refusing to seed project ${projectId()}: it is not the emulator. Pass --project-confirm ${projectId()} to do it on purpose.`);
  process.exit(1);
}
const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 6) {
  console.error('Set DEMO_PASSWORD (6 characters or more) for the four named demo accounts.');
  process.exit(1);
}

// --- deterministic helpers ---
let state = 497_2026;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const around = (mean: number, spread: number, max: number) => Math.max(0, Math.min(max, Math.round(mean + (random() + random() + random() - 1.5) * spread)));
const at = (date: string, days = 0) => Date.parse(`${date}T09:00:00Z`) + days * 86_400_000;
const DOMAIN = 'demo.srms.example';
const BASE = at('2024-09-01');

const writes: { path: string; data: object }[] = [];
const put = (collection: keyof typeof COLLECTIONS, id: string, data: object) => writes.push({ path: `${COLLECTIONS[collection]}/${id}`, data });

// --- structure ---
const settings = { ...defaultSettings(BASE), currentSessionId: '2025-2026', currentSemesterId: '2025-2026_2' };
put('settings', SETTINGS_DOC, settings);

const DEPARTMENTS = [['CSC', 'Computer Science'], ['MTH', 'Mathematics'], ['PHY', 'Physics']] as const;
const departments: DepartmentDoc[] = DEPARTMENTS.map(([code, name]) => ({ id: ids.department(code), code, name, createdAt: BASE, updatedAt: BASE }));
const PROGRAMMES = [['BSC-CSC', 'B.Sc. Computer Science', 0], ['BSC-SWE', 'B.Sc. Software Engineering', 0], ['BSC-MTH', 'B.Sc. Mathematics', 1], ['BSC-PHY', 'B.Sc. Physics', 2]] as const;
const programmes: ProgrammeDoc[] = PROGRAMMES.map(([code, name, d]) => ({
  id: ids.programme(code), code, name, departmentId: departments[d].id, type: 'Undergraduate degree', levels: [100, 200, 300, 400], createdAt: BASE, updatedAt: BASE,
}));

const SESSIONS = [['2024/2025', '2024-09-16', '2025-07-25', 'completed'], ['2025/2026', '2025-09-15', '2026-07-24', 'active']] as const;
const sessions = SESSIONS.map(([name, startDate, endDate, status]) => sessionDoc(name, { startDate, endDate, status }, BASE));
const semesters: SemesterDoc[] = sessions.flatMap((session) => {
  const year = session.order;
  const current = session.status === 'active';
  return [
    semesterDoc(session, 1, { startDate: `${year}-09-16`, endDate: `${year + 1}-02-06`, status: 'completed' }, BASE),
    semesterDoc(session, 2, { startDate: `${year + 1}-02-23`, endDate: `${year + 1}-07-24`, status: current ? 'active' : 'completed' }, BASE),
  ];
});

const TITLES = [
  ['Introduction to Computing', 'Programming Fundamentals', 'Data Structures', 'Database Systems'],
  ['Elementary Mathematics I', 'Elementary Mathematics II', 'Linear Algebra', 'Real Analysis'],
  ['General Physics I', 'General Physics II', 'Electromagnetism', 'Modern Physics'],
];
/** Four per department: level 100 and 200, one for each semester. */
const courses: (CourseDoc & { semester: 1 | 2 })[] = departments.flatMap((department, d) =>
  TITLES[d].map((title, i) => {
    const level = i < 2 ? 100 : 200;
    const semester = ((i % 2) + 1) as 1 | 2;
    const code = `${department.code} ${level + semester}`;
    return { id: ids.course(code), code, title, departmentId: department.id, programmeId: null, level, units: i % 2 ? 2 : 3, classification: 'core' as const, active: true, createdAt: BASE, updatedAt: BASE, semester };
  }),
);

// --- people ---
const FIRST = ['Adaeze', 'Bolanle', 'Chidi', 'Damilola', 'Emeka', 'Folake', 'Gbenga', 'Halima', 'Ifeoma', 'Jide', 'Kelechi', 'Lami', 'Musa', 'Ngozi', 'Obinna', 'Patience', 'Rahila', 'Segun', 'Tunde', 'Uche', 'Yetunde', 'Zainab'];
const LAST = ['Adebayo', 'Bello', 'Chukwu', 'Danjuma', 'Eze', 'Fashola', 'Garba', 'Ibrahim', 'Jimoh', 'Kalu', 'Lawal', 'Musa', 'Nwosu', 'Okafor', 'Peters', 'Salami', 'Tanko', 'Usman'];
let person = 0;
const nextName = () => {
  const name = `${FIRST[(person * 7) % FIRST.length]} ${LAST[(person * 5 + Math.floor(person / LAST.length)) % LAST.length]}`;
  person += 1;
  return name;
};

const users: UserDoc[] = [];
function account(uid: string, local: string, role: Role, fullName: string, extra: Partial<UserDoc> = {}): UserDoc {
  const user: UserDoc = { uid, fullName, email: `${local}@${DOMAIN}`, role, status: 'active', studentId: null, staffNo: null, departmentId: null, phone: null, createdAt: BASE, updatedAt: BASE, ...extra };
  users.push(user);
  return user;
}
const admin = account('demo-admin', 'admin', 'admin', `${nextName()} (Demo Administrator)`, { staffNo: 'DA/ADM/001', owner: true });
const officer = account('demo-officer', 'officer', 'exam_officer', `${nextName()} (Demo Exam Officer)`, { staffNo: 'DA/EXO/001' });
/** Lecturer 0 is the named account; departments are 0,0,1,2. */
const lecturers = [0, 0, 1, 2].map((d, i) =>
  account(`demo-lecturer-${i + 1}`, i === 0 ? 'lecturer' : `lecturer${i + 1}`, 'lecturer', i === 0 ? `${nextName()} (Demo Lecturer)` : `Dr ${nextName()}`, { staffNo: `DA/LEC/00${i + 1}`, departmentId: departments[d].id }));

const students: StudentDoc[] = Array.from({ length: 40 }, (_, i) => {
  const d = i % 3;
  const cohort = i % 2; // 0: admitted 2024/2025 (now level 200); 1: admitted 2025/2026 (level 100)
  const named = i === 0;
  const fullName = named ? `${nextName()} (Demo Student)` : nextName();
  const regNo = `DA/${departments[d].code}/${24 + cohort}/${String(i + 1).padStart(3, '0')}`;
  const id = ids.student(regNo);
  const programme = d === 0 && i % 4 === 3 ? programmes[1] : programmes[[0, 2, 3][d]];
  const local = named ? 'student' : `${fullName.toLowerCase().replace(/[^a-z]+/g, '.')}.${String(i + 1).padStart(3, '0')}`;
  const user = account(`demo-student-${String(i + 1).padStart(3, '0')}`, local, 'student', fullName, { studentId: id, departmentId: departments[d].id });
  return {
    id, regNo, fullName, nameLower: fullName.toLowerCase(), email: user.email, userUid: user.uid, departmentId: departments[d].id, programmeId: programme.id,
    level: cohort === 0 ? 200 : 100, admissionSessionId: sessions[cohort].id, status: 'active' as const, createdAt: BASE, updatedAt: BASE,
  };
});
const showcaseId = students.find((s) => s.fullName.includes('(Demo Student)'))?.id;
const ability = new Map(students.map((s) => [s.id, random() * 16 - 8]));

// --- offerings and the workflow ---
const audits: ReturnType<typeof auditDoc>[] = [];
function log(action: ActionName, actor: UserDoc, when: number, offering: OfferingDoc, summary: string, reason?: string) {
  const id = `seed-${String(audits.length + 1).padStart(4, '0')}`;
  audits.push(auditDoc(id, action, { actor, requestId: `seed-${id}`, now: when }, { targetType: 'offering', targetId: offering.id, summary: `${summary} ${offering.courseCode}, ${offering.semesterName} ${offering.sessionName}.`, reason }));
}

function randomEntry(studentId: string, offering: OfferingDoc): ScoreEntry {
  const roll = random();
  // The named demo student is a steady, above-average student, so the showcase account has a full record.
  if (studentId === showcaseId) return { ca: around(22, 6, offering.assessmentPolicy.caMax), exam: around(45, 14, offering.assessmentPolicy.examMax), remark: 'none' };
  if (roll < 0.03) return { ca: null, exam: null, remark: 'absent' };
  if (roll < 0.045) return { ca: null, exam: null, remark: 'incomplete' };
  const lift = ability.get(studentId) ?? 0;
  return { ca: around(18 + lift * 0.4, 14, offering.assessmentPolicy.caMax), exam: around(42 + lift, 26, offering.assessmentPolicy.examMax), remark: 'none' };
}

/** What stage each current-semester offering stops at; `entered` is the share of rows with scores. */
const CURRENT: Record<string, { status: BatchStatus; entered: number }> = {
  'csc-102': { status: 'draft', entered: 0.5 }, 'csc-202': { status: 'published', entered: 1 },
  'mth-102': { status: 'returned', entered: 1 }, 'mth-202': { status: 'submitted', entered: 1 },
  'phy-102': { status: 'under_review', entered: 1 }, 'phy-202': { status: 'approved', entered: 1 },
};
const RETURN_COMMENT = 'Two CA scores look transposed against the attendance sheet. Please check and resubmit.';
const reached = (status: BatchStatus, ...stages: BatchStatus[]) => stages.includes(status);

const allResults: ResultDoc[] = [];
const offerings: OfferingDoc[] = [];
for (const semester of semesters) {
  const isCurrent = semester.id === settings.currentSemesterId;
  for (const course of courses.filter((c) => c.semester === semester.number)) {
    const d = departments.findIndex((dep) => dep.id === course.departmentId);
    // The cohort admitted in session k reads level-100 courses in k and level-200 courses in k+1.
    const cohortSession = sessions.find((s) => s.order === Number(semester.sessionId.slice(0, 4)) - (course.level / 100 - 1));
    // Every student in the cohort takes the course, whichever department offers it, so a semester has several courses.
    const klass = students.filter((s) => s.admissionSessionId === cohortSession?.id);
    if (klass.length === 0) continue;
    // The named lecturer takes every second-semester CSC course and MTH 102, so they hold a draft, a returned and a published batch.
    const lecturer = (d === 0 && course.semester === 2) || course.id === 'mth-102' ? lecturers[0] : lecturers[d === 0 ? 1 : d + 1];
    const plan = isCurrent ? CURRENT[course.id] : { status: 'published' as const, entered: 1 };
    const opened = at(semester.startDate, 7);
    const end = isCurrent ? at('2026-06-01') : at(semester.endDate);

    const offering = offeringDoc(course, semester, [lecturer], settings.assessmentPolicy, settings.gradingScheme, opened);
    offering.enrollmentCount = klass.length;
    let rows = klass.map((student, i) => {
      const row = resultDoc(offering, student, opened);
      if (i >= Math.ceil(klass.length * plan.entered)) return row;
      return { ...row, ...scoreFields(randomEntry(student.id, offering), offering).fields, enteredBy: lecturer.uid, updatedAt: end };
    });

    if (plan.status !== 'draft') {
      Object.assign(offering, { version: 1, stats: batchStats(rows, offering), submittedAt: end + 1 * 3600_000, submittedBy: lecturer.uid, submittedByName: lecturer.fullName });
      log('results.submit', lecturer, offering.submittedAt as number, offering, 'Submitted version 1 of the results for');
    }
    if (reached(plan.status, 'under_review', 'returned', 'approved', 'published')) {
      offering.reviewStartedAt = end + 26 * 3600_000;
      log('results.startReview', officer, offering.reviewStartedAt, offering, 'Started reviewing the results for');
    }
    if (reached(plan.status, 'returned', 'approved', 'published')) {
      const approved = plan.status !== 'returned';
      Object.assign(offering, { reviewedAt: end + 30 * 3600_000, reviewedBy: officer.uid, reviewedByName: officer.fullName, reviewComment: approved ? null : RETURN_COMMENT, approvedAt: approved ? end + 30 * 3600_000 : null });
      if (approved) log('results.approve', officer, end + 30 * 3600_000, offering, 'Approved the results for');
      else log('results.return', officer, end + 30 * 3600_000, offering, 'Returned to the lecturer the results for', RETURN_COMMENT);
    }
    if (plan.status === 'published') {
      Object.assign(offering, { publishedAt: end + 50 * 3600_000, publishedBy: admin.uid, publishedByName: admin.fullName });
      log('results.publish', admin, end + 50 * 3600_000, offering, 'Published the results for');
    }
    offering.status = plan.status;
    offering.updatedAt = end + 50 * 3600_000;
    rows = rows.map((row) => ({ ...row, status: plan.status, published: plan.status === 'published', publishedAt: offering.publishedAt }));

    offerings.push(offering);
    allResults.push(...rows);
    for (const student of klass) put('registrations', ids.result(offering.id, student.id), registrationDoc(offering, student, opened));
  }
}

// --- corrections: one approved (with its revision) on a past batch, one pending on the current published batch ---
function correction(id: string, offeringId: string, when: number, approve: boolean): void {
  const offering = offerings.find((o) => o.id === offeringId) as OfferingDoc;
  const lecturer = users.find((u) => u.uid === offering.lecturerUids[0]) as UserDoc;
  const index = allResults.findIndex((r) => r.offeringId === offeringId && r.remark === 'none' && r.exam !== null && r.exam <= offering.assessmentPolicy.examMax - 6);
  const result = allResults[index];
  const corrected = { ...result, ...scoreFields({ ca: result.ca, exam: (result.exam as number) + 6, remark: 'none' }, offering).fields, version: result.version + 1, updatedAt: when + 86_400_000 };
  const doc: CorrectionDoc = {
    id, resultId: result.id, offeringId, studentId: result.studentId, studentName: result.studentName, regNo: result.regNo, courseCode: result.courseCode, courseTitle: result.courseTitle,
    lecturerUids: result.lecturerUids, original: scoreSnapshot(result), proposed: scoreSnapshot(corrected),
    reason: 'Six examination marks for question 4 were left out when the script total was added.',
    requestedBy: lecturer.uid, requestedByName: lecturer.fullName, requestedAt: when,
    status: approve ? 'approved' : 'pending', reviewedBy: approve ? officer.uid : null, reviewedByName: approve ? officer.fullName : null,
    reviewComment: approve ? 'Confirmed against the marked script.' : null, reviewedAt: approve ? when + 86_400_000 : null,
  };
  put('corrections', id, doc);
  log('corrections.request', lecturer, when, offering, `Requested a correction for ${result.regNo} in`, doc.reason);
  if (!approve) return;
  const revision: ResultRevisionDoc = { version: result.version, ca: result.ca, exam: result.exam, remark: result.remark, total: result.total, grade: result.grade, point: result.point, correctionId: id, replacedAt: when + 86_400_000, replacedBy: officer.uid };
  writes.push({ path: `${COLLECTIONS.results}/${result.id}/revisions/${result.version}`, data: revision });
  allResults[index] = corrected;
  offering.stats = batchStats(allResults.filter((r) => r.offeringId === offeringId), offering);
  log('corrections.decide', officer, when + 86_400_000, offering, `Approved the correction for ${result.regNo} in`, doc.reviewComment ?? undefined);
}
correction('seed-correction-approved', 'csc-102_2024-2025_2', at('2025-08-04'), true);
correction('seed-correction-pending', 'csc-202_2025-2026_2', at('2026-06-08'), false);

const summaries = students.flatMap((student) => summaryDocs(allResults.filter((r) => r.studentId === student.id && r.published), settings, at('2026-06-10')));

// --- write ---
for (const d of departments) put('departments', d.id, d);
for (const p of programmes) put('programmes', p.id, p);
for (const s of sessions) put('sessions', s.id, s);
for (const s of semesters) put('semesters', s.id, s);
for (const { semester: _semester, ...course } of courses) put('courses', course.id, course);
for (const u of users) put('users', u.uid, u);
for (const s of students) put('students', s.id, s);
for (const o of offerings) put('offerings', o.id, o);
for (const r of allResults) put('results', r.id, r);
for (const s of summaries) put('summaries', s.id, s);
for (const a of audits) put('auditLogs', a.id, a);

// Deterministic uids: remove any earlier copies so a re-run replaces them.
await auth().deleteUsers(users.map((u) => u.uid));
const imported = await auth().importUsers(users.map((u) => ({ uid: u.uid, email: u.email, displayName: u.fullName, emailVerified: true })));
if (imported.failureCount) throw new Error(`Could not create ${imported.failureCount} demo accounts: ${imported.errors[0].error.message}`);
for (const named of [admin, officer, lecturers[0], users.find((u) => u.email === `student@${DOMAIN}`) as UserDoc]) await auth().updateUser(named.uid, { password });

for (let i = 0; i < writes.length; i += 400) {
  const batch = db().batch();
  for (const write of writes.slice(i, i + 400)) batch.set(db().doc(write.path), write.data);
  await batch.commit();
}

const byStatus = offerings.reduce<Record<string, number>>((acc, o) => ({ ...acc, [o.status]: (acc[o.status] ?? 0) + 1 }), {});
console.log(`Seeded project ${projectId()}: ${departments.length} departments, ${programmes.length} programmes, ${sessions.length} sessions, ${semesters.length} semesters, ${courses.length} courses,`);
console.log(`${students.length} students, ${lecturers.length} lecturers, 1 exam officer, 1 administrator, ${offerings.length} offerings ${JSON.stringify(byStatus)},`);
console.log(`${allResults.length} results, ${summaries.length} summaries, 2 corrections, ${audits.length} audit entries. Named accounts: admin@, lecturer@, officer@, student@${DOMAIN}.`);

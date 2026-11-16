import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');

const OFFERING_A = 'csc-101_2025-2026_1'; // lecturer A, published
const OFFERING_A2 = 'csc-102_2025-2026_1'; // lecturer A, still a draft
const OFFERING_B = 'mth-101_2025-2026_1'; // lecturer B

const user = (uid: string, role: string, status = 'active') => ({ uid, role, status, fullName: uid, email: `${uid}@example.com` });
const result = (offeringId: string, n: string, lecturerUids: string[], published: boolean) => ({
  offeringId,
  studentId: `stu-00${n}`,
  studentUid: `stu${n}`,
  lecturerUids,
  published,
  status: published ? 'published' : 'draft',
  ca: 20,
  exam: 50,
  total: 70,
  grade: 'A',
});

const SEED: Record<string, object> = {
  'settings/institution': { name: 'Demo' },
  'courses/csc-101': { code: 'CSC 101' },
  'policyHistory/p1': { version: 1 },
  'users/admin1': user('admin1', 'admin'),
  'users/officer1': user('officer1', 'exam_officer'),
  'users/lectA': user('lectA', 'lecturer'),
  'users/lectB': user('lectB', 'lecturer'),
  'users/lectSusp': user('lectSusp', 'lecturer', 'suspended'),
  'users/stu1': user('stu1', 'student'),
  'users/stu2': user('stu2', 'student'),
  'users/stu3': user('stu3', 'student', 'suspended'),
  'students/stu-001': { userUid: 'stu1' },
  'students/stu-002': { userUid: 'stu2' },
  [`offerings/${OFFERING_A}`]: { lecturerUids: ['lectA', 'lectSusp'], status: 'published' },
  [`offerings/${OFFERING_A2}`]: { lecturerUids: ['lectA'], status: 'draft' },
  [`offerings/${OFFERING_B}`]: { lecturerUids: ['lectB'], status: 'draft' },
  [`results/${OFFERING_A}_stu-001`]: result(OFFERING_A, '1', ['lectA', 'lectSusp'], true),
  [`results/${OFFERING_A}_stu-002`]: result(OFFERING_A, '2', ['lectA', 'lectSusp'], true),
  [`results/${OFFERING_A}_stu-003`]: result(OFFERING_A, '3', ['lectA', 'lectSusp'], true),
  [`results/${OFFERING_A2}_stu-001`]: result(OFFERING_A2, '1', ['lectA'], false),
  [`results/${OFFERING_A2}_stu-002`]: result(OFFERING_A2, '2', ['lectA'], false),
  [`results/${OFFERING_B}_stu-001`]: result(OFFERING_B, '1', ['lectB'], false),
  [`results/${OFFERING_A}_stu-001/revisions/1`]: { version: 1, total: 60 },
  [`registrations/${OFFERING_A}_stu-001`]: { studentUid: 'stu1' },
  [`registrations/${OFFERING_A}_stu-002`]: { studentUid: 'stu2' },
  'summaries/stu-001_2025-2026_1': { studentUid: 'stu1', gpa: 5 },
  'summaries/stu-002_2025-2026_1': { studentUid: 'stu2', gpa: 5 },
  'corrections/corA': { lecturerUids: ['lectA'], status: 'pending' },
  'corrections/corB': { lecturerUids: ['lectB'], status: 'pending' },
  'signups/ghost': { uid: 'ghost', status: 'pending', regNo: 'DA/099', createdAt: 2 },
  'signups/ghost2': { uid: 'ghost2', status: 'pending', regNo: 'DA/098', createdAt: 1 },
  'auditLogs/logAdmin': { actorUid: 'admin1', scope: 'accounts' },
  'auditLogs/logResults': { actorUid: 'admin1', scope: 'results' },
  'auditLogs/logLectA': { actorUid: 'lectA', scope: 'results' },
  'auditLogs/logOfficer': { actorUid: 'officer1', scope: 'settings' },
};

let env: RulesTestEnvironment;
const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-prj497',
    firestore: { host, port: Number(port), rules: readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8') },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all(Object.entries(SEED).map(([path, data]) => db.doc(path).set(data)));
  });
});

afterAll(async () => {
  await env?.cleanup();
});

describe('students', () => {
  it('read their own published result, by id and by the documented query', async () => {
    const db = as('stu1');
    await assertSucceeds(db.doc(`results/${OFFERING_A}_stu-001`).get());
    const snap = await assertSucceeds(db.collection('results').where('studentUid', '==', 'stu1').where('published', '==', true).get());
    expect(snap.docs.map((d) => d.id)).toEqual([`${OFFERING_A}_stu-001`]);
  });

  it('cannot read their own unpublished result', async () => {
    const db = as('stu1');
    await assertFails(db.doc(`results/${OFFERING_A2}_stu-001`).get());
    await assertFails(db.collection('results').where('studentUid', '==', 'stu1').where('published', '==', false).get());
  });

  it('cannot query results without both filters', async () => {
    const db = as('stu1');
    await assertFails(db.collection('results').get());
    await assertFails(db.collection('results').where('studentUid', '==', 'stu1').get());
    await assertFails(db.collection('results').where('published', '==', true).get());
  });

  it("cannot read another student's result, record, summary, registration or account", async () => {
    const db = as('stu1');
    await assertFails(db.doc(`results/${OFFERING_A}_stu-002`).get());
    await assertFails(db.collection('results').where('studentUid', '==', 'stu2').where('published', '==', true).get());
    await assertFails(db.doc('students/stu-002').get());
    await assertFails(db.doc('summaries/stu-002_2025-2026_1').get());
    await assertFails(db.doc(`registrations/${OFFERING_A}_stu-002`).get());
    await assertFails(db.doc('users/stu2').get());
    await assertFails(db.collection('users').get());
  });

  it('read their own record, summaries, registrations, account and the reference data', async () => {
    const db = as('stu1');
    await assertSucceeds(db.doc('users/stu1').get());
    await assertSucceeds(db.doc('students/stu-001').get());
    await assertSucceeds(db.collection('students').where('userUid', '==', 'stu1').get());
    await assertSucceeds(db.collection('summaries').where('studentUid', '==', 'stu1').get());
    await assertSucceeds(db.collection('registrations').where('studentUid', '==', 'stu1').get());
    await assertSucceeds(db.doc('settings/institution').get());
    await assertSucceeds(db.collection('courses').get());
  });

  it('cannot read offerings, corrections, revisions, audit logs or policy history', async () => {
    const db = as('stu1');
    await assertFails(db.doc(`offerings/${OFFERING_A}`).get());
    await assertFails(db.collection('offerings').get());
    await assertFails(db.doc('corrections/corA').get());
    await assertFails(db.doc(`results/${OFFERING_A}_stu-001/revisions/1`).get());
    await assertFails(db.collection('auditLogs').where('actorUid', '==', 'stu1').get());
    await assertFails(db.doc('policyHistory/p1').get());
  });
});

describe('lecturers', () => {
  it('read their own offerings and results, published or not, with the array-contains query', async () => {
    const db = as('lectA');
    await assertSucceeds(db.doc(`offerings/${OFFERING_A2}`).get());
    await assertSucceeds(db.doc(`results/${OFFERING_A2}_stu-001`).get());
    const offerings = await assertSucceeds(db.collection('offerings').where('lecturerUids', 'array-contains', 'lectA').get());
    expect(offerings.size).toBe(2);
    const results = await assertSucceeds(
      db.collection('results').where('lecturerUids', 'array-contains', 'lectA').where('offeringId', '==', OFFERING_A).get(),
    );
    expect(results.size).toBe(3);
    await assertSucceeds(db.collection('corrections').where('lecturerUids', 'array-contains', 'lectA').get());
  });

  it('cannot run an unfiltered query', async () => {
    const db = as('lectA');
    await assertFails(db.collection('results').get());
    await assertFails(db.collection('offerings').get());
    await assertFails(db.collection('corrections').get());
  });

  it("cannot read another lecturer's offering", async () => {
    const db = as('lectB');
    await assertFails(db.doc(`offerings/${OFFERING_A}`).get());
    await assertFails(db.doc(`results/${OFFERING_A}_stu-001`).get());
    await assertFails(db.doc('corrections/corA').get());
    await assertFails(db.collection('results').where('lecturerUids', 'array-contains', 'lectA').get());
    const own = await assertSucceeds(
      db.collection('results').where('lecturerUids', 'array-contains', 'lectB').where('offeringId', '==', OFFERING_A).get(),
    );
    expect(own.size).toBe(0);
  });

  it('cannot read student records, registrations, summaries, revisions, other accounts or policy history', async () => {
    const db = as('lectA');
    await assertFails(db.doc('students/stu-001').get());
    await assertFails(db.doc(`registrations/${OFFERING_A}_stu-001`).get());
    await assertFails(db.doc('summaries/stu-001_2025-2026_1').get());
    await assertFails(db.doc(`results/${OFFERING_A}_stu-001/revisions/1`).get());
    await assertFails(db.doc('users/lectB').get());
    await assertFails(db.doc('policyHistory/p1').get());
  });

  it('read only their own audit entries', async () => {
    const db = as('lectA');
    await assertSucceeds(db.doc('auditLogs/logLectA').get());
    await assertSucceeds(db.collection('auditLogs').where('actorUid', '==', 'lectA').get());
    await assertFails(db.doc('auditLogs/logResults').get());
    await assertFails(db.collection('auditLogs').where('scope', '==', 'results').get());
  });
});

describe('exam officer and administrator', () => {
  it('the officer reads every result, offering, student, correction and revision', async () => {
    const db = as('officer1');
    await assertSucceeds(db.collection('results').get());
    await assertSucceeds(db.collection('offerings').get());
    await assertSucceeds(db.collection('students').get());
    await assertSucceeds(db.collection('registrations').get());
    await assertSucceeds(db.collection('summaries').get());
    await assertSucceeds(db.collection('corrections').get());
    await assertSucceeds(db.collection(`results/${OFFERING_A}_stu-001/revisions`).get());
  });

  it('the officer reads own and results-scope audit entries, and no other account or policy history', async () => {
    const db = as('officer1');
    await assertSucceeds(db.doc('auditLogs/logOfficer').get());
    await assertSucceeds(db.collection('auditLogs').where('scope', '==', 'results').get());
    await assertSucceeds(db.collection('auditLogs').where('actorUid', '==', 'officer1').get());
    await assertFails(db.doc('auditLogs/logAdmin').get());
    await assertFails(db.collection('auditLogs').get());
    await assertSucceeds(db.doc('users/officer1').get());
    await assertFails(db.doc('users/stu1').get());
    await assertFails(db.collection('users').get());
    await assertFails(db.doc('policyHistory/p1').get());
  });

  it('the administrator reads everything', async () => {
    const db = as('admin1');
    await assertSucceeds(db.collection('users').get());
    await assertSucceeds(db.collection('auditLogs').get());
    await assertSucceeds(db.collection('policyHistory').get());
    await assertSucceeds(db.collection('results').get());
    await assertSucceeds(db.doc(`results/${OFFERING_A}_stu-001/revisions/1`).get());
  });
});

describe('accounts that are not active', () => {
  it('nobody signed in reads anything, settings included', async () => {
    const db = anon();
    await assertFails(db.doc('settings/institution').get());
    await assertFails(db.collection('courses').get());
    await assertFails(db.doc(`results/${OFFERING_A}_stu-001`).get());
    await assertFails(db.collection('users').get());
  });

  it('a suspended lecturer loses the reads the assignment would give', async () => {
    const db = as('lectSusp');
    await assertFails(db.doc(`offerings/${OFFERING_A}`).get());
    await assertFails(db.collection('results').where('lecturerUids', 'array-contains', 'lectSusp').get());
    // Its own account record stays readable, so the app can show the suspension.
    await assertSucceeds(db.doc('users/lectSusp').get());
    await assertFails(db.doc('users/lect1').get());
    await assertFails(db.doc('settings/institution').get());
  });

  it('a suspended student loses their own published result', async () => {
    const db = as('stu3');
    await assertFails(db.doc(`results/${OFFERING_A}_stu-003`).get());
    await assertFails(db.collection('results').where('studentUid', '==', 'stu3').where('published', '==', true).get());
    await assertFails(db.doc('settings/institution').get());
  });

  it('a signed-in user with no users document is denied everything', async () => {
    const db = as('ghost');
    // Reading its own (missing) record is allowed and returns nothing; all else is denied.
    await assertSucceeds(db.doc('users/ghost').get());
    await assertFails(db.doc('settings/institution').get());
    await assertFails(db.collection('courses').get());
    await assertFails(db.collection('results').where('studentUid', '==', 'ghost').where('published', '==', true).get());
    await assertFails(db.doc('users/ghost').set(user('ghost', 'admin')));
  });
});

describe('self-registration requests', () => {
  it('an account with no users document reads its own request, and one that does not exist yet', async () => {
    await assertSucceeds(as('ghost').doc('signups/ghost').get());
    const missing = await assertSucceeds(as('ghost3').doc('signups/ghost3').get());
    expect(missing.exists).toBe(false);
  });

  it("cannot read another account's request, signed in or not", async () => {
    await assertFails(as('ghost').doc('signups/ghost2').get());
    await assertFails(as('stu1').doc('signups/ghost').get());
    await assertFails(as('lectA').doc('signups/ghost').get());
    await assertFails(as('officer1').doc('signups/ghost').get());
    await assertFails(anon().doc('signups/ghost').get());
  });

  it('cannot list requests, even filtered to itself', async () => {
    await assertFails(as('ghost').collection('signups').get());
    await assertFails(as('ghost').collection('signups').where('uid', '==', 'ghost').get());
    await assertFails(as('officer1').collection('signups').where('status', '==', 'pending').get());
  });

  it('cannot write its request or approve itself', async () => {
    const db = as('ghost');
    await assertFails(db.doc('signups/ghost').set({ uid: 'ghost', status: 'approved' }));
    await assertFails(db.doc('signups/ghost').update({ status: 'approved' }));
    await assertFails(db.doc('signups/ghost').delete());
    await assertFails(as('ghost3').doc('signups/ghost3').set({ uid: 'ghost3', status: 'pending' }));
    await assertFails(as('admin1').doc('signups/ghost').update({ status: 'approved' }));
  });

  it('the administrator gets and lists requests, with the page query', async () => {
    const db = as('admin1');
    await assertSucceeds(db.doc('signups/ghost').get());
    const pending = await assertSucceeds(db.collection('signups').where('status', '==', 'pending').orderBy('createdAt', 'desc').get());
    expect(pending.docs.map((d) => d.id)).toEqual(['ghost', 'ghost2']);
  });

  it('nothing in signups was changed by the attempts', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      const all = await context.firestore().collection('signups').get();
      expect(all.docs.map((d) => [d.id, d.data().status])).toEqual([['ghost', 'pending'], ['ghost2', 'pending']]);
    });
  });
});

describe('writes are denied to everyone', () => {
  it('a student cannot promote themselves, create an account document or change a grade', async () => {
    const db = as('stu1');
    await assertFails(db.doc('users/stu1').update({ role: 'admin' }));
    await assertFails(db.doc('users/stu1').set(user('stu1', 'admin')));
    await assertFails(db.doc('users/stu1-second').set(user('stu1', 'admin')));
    await assertFails(db.doc(`results/${OFFERING_A}_stu-001`).update({ grade: 'A', total: 100 }));
    await assertFails(db.doc('summaries/stu-001_2025-2026_1').update({ gpa: 5 }));
  });

  it('a lecturer cannot update a result or flip published', async () => {
    const db = as('lectA');
    await assertFails(db.doc(`results/${OFFERING_A2}_stu-001`).update({ ca: 30 }));
    await assertFails(db.doc(`results/${OFFERING_A2}_stu-001`).update({ published: true }));
    await assertFails(db.doc(`offerings/${OFFERING_A2}`).update({ status: 'submitted' }));
  });

  it('an officer cannot publish a batch', async () => {
    await assertFails(as('officer1').doc(`offerings/${OFFERING_A2}`).update({ status: 'published' }));
  });

  it.each(['admin1', 'officer1', 'lectA', 'stu1'])('%s cannot create, update or delete in any collection', async (uid) => {
    const db = as(uid);
    for (const path of Object.keys(SEED)) {
      const collection = path.slice(0, path.lastIndexOf('/'));
      await assertFails(db.doc(path).update({ touched: true }));
      await assertFails(db.doc(path).delete());
      await assertFails(db.collection(collection).add({ touched: true }));
    }
  });

  it('nothing was changed by any of the attempts', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      expect((await db.doc('users/stu1').get()).data()).toEqual(SEED['users/stu1']);
      expect((await db.collection('auditLogs').get()).size).toBe(4);
      expect((await db.collection('users').get()).size).toBe(8);
      expect((await db.doc(`results/${OFFERING_A2}_stu-001`).get()).get('published')).toBe(false);
    });
  });
});

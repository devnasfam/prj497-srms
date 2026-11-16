// Exercises student self-registration against a deployed site with a throwaway account, then deletes it.
// Usage: FIREBASE_SERVICE_ACCOUNT=<base64> DEMO_PASSWORD=... WEB_API_KEY=... BASE_URL=https://... npx tsx scripts/live-signup-check.ts
import { randomBytes } from 'node:crypto';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const need = (name: string) => { const v = process.env[name]; if (!v) throw new Error(`Set ${name}.`); return v; };
const BASE = need('BASE_URL'); const KEY = need('WEB_API_KEY'); const DEMO = need('DEMO_PASSWORD');
initializeApp({ credential: cert(JSON.parse(Buffer.from(need('FIREBASE_SERVICE_ACCOUNT'), 'base64').toString('utf8'))) });
const idp = (method: string, body: object) =>
  fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json() as Promise<Record<string, any>>);
const api = (token: string, action: string, input: object) =>
  fetch(`${BASE}/api`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ action, input }) }).then((r) => r.json() as Promise<Record<string, any>>);
const signIn = async (email: string, password: string) => (await idp('signInWithPassword', { email, password, returnSecureToken: true })).idToken as string;

let failures = 0;
const check = (label: string, ok: boolean, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${ok ? '' : `  ${detail}`}`); if (!ok) failures += 1; };

const ROLE = process.env.ROLE ?? 'student';
const tag = randomBytes(4).toString('hex');
const email = `signup-check-${tag}@demo.srms.example`; const password = `Check-${randomBytes(8).toString('hex')}`; const regNo = `CHK/${tag}`;
const created = await idp('signUp', { email, password, returnSecureToken: true });
const uid = created.localId as string;
check('new account is created', Boolean(uid), JSON.stringify(created.error ?? {}));
try {
  const sent = await idp('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: created.idToken, continueUrl: `${BASE}/onboarding` });
  check('Firebase accepts the verification email request with the site as continue URL', sent.email === email, JSON.stringify(sent.error ?? {}));
  const before = await api(created.idToken, 'signup.submit', (ROLE === 'student' ? { fullName: 'Signup Check', role: ROLE, regNo } : { fullName: 'Signup Check', role: ROLE, staffNo: regNo }));
  check('unverified account cannot submit a registration', before.error?.code === 'forbidden', JSON.stringify(before));

  // Stands in for the student opening the emailed link (a second link request this soon is rate limited).
  await getAuth().updateUser(uid, { emailVerified: true });
  const token = await signIn(email, password);
  const submitted = await api(token, 'signup.submit', (ROLE === 'student' ? { fullName: 'Signup Check', role: ROLE, regNo } : { fullName: 'Signup Check', role: ROLE, staffNo: regNo }));
  check('verified account submits a registration', submitted.ok === true, JSON.stringify(submitted));
  const signup = (await getFirestore().doc(`signups/${uid}`).get()).data();
  check('registration is pending with the verified email', signup?.status === 'pending' && signup?.email === email);
  const escalate = await api(token, 'users.setRole', { uid, role: 'admin', reason: 'x' });
  check('pending account cannot run a staff action', escalate.ok === false, JSON.stringify(escalate));
  const self = await api(token, 'signups.decide', { uid, approve: true, departmentId: null, programmeId: null, level: null, comment: '' });
  check('pending account cannot approve itself', self.ok === false, JSON.stringify(self));

  const admin = await signIn('admin@demo.srms.example', DEMO);
  const programme = (await getFirestore().collection('programmes').limit(1).get()).docs[0].data();
  const decided = await api(admin, 'signups.decide', ROLE === 'student' ? { uid, approve: true, departmentId: programme.departmentId, programmeId: programme.id, level: programme.levels[0], comment: '' } : { uid, approve: true, departmentId: null, programmeId: null, level: null, comment: '' });
  check('administrator approves the registration', decided.ok === true, JSON.stringify(decided));
  const user = (await getFirestore().doc(`users/${uid}`).get()).data();
  check(`approved account is an active ${ROLE}`, user?.role === ROLE && user?.status === 'active');
  const profile = await api(await signIn(email, password), 'profile.update', { phone: '+234 800 000 0001' });
  check('approved student can use the portal', profile.ok === true, JSON.stringify(profile));
  const again = await api(token, 'signup.submit', (ROLE === 'student' ? { fullName: 'Signup Check', role: ROLE, regNo } : { fullName: 'Signup Check', role: ROLE, staffNo: regNo }));
  check('an approved account cannot register again', again.ok === false, JSON.stringify(again));
} finally {
  const db = getFirestore(); const user = (await db.doc(`users/${uid}`).get()).data();
  await Promise.all([db.doc(`signups/${uid}`).delete(), db.doc(`users/${uid}`).delete(), user?.studentId ? db.doc(`students/${user.studentId}`).delete() : null, getAuth().deleteUser(uid)]);
  console.log('throwaway account removed');
}
process.exit(failures ? 1 : 0);

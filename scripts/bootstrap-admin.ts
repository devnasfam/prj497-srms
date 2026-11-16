/**
 * Creates the first administrator.
 *   npm run bootstrap:admin -- <email> "<Full Name>" [--force]
 * Uses the emulators when their env vars are set, FIREBASE_SERVICE_ACCOUNT otherwise.
 */
import { SETTINGS_DOC, type UserDoc } from '../shared/models';
import { auth, projectId } from '../server/admin';
import { setupLink } from '../server/authUsers';
import { defaultSettings } from '../server/build';
import { loadLocalEnv } from '../server/env';
import { col, load, ref } from '../server/store';

loadLocalEnv();
const args = process.argv.slice(2);
const force = args.includes('--force');
const [emailArg, fullName] = args.filter((arg) => arg !== '--force');
const email = emailArg?.trim().toLowerCase();
if (!email || !email.includes('@') || !fullName?.trim()) {
  console.error('Usage: npm run bootstrap:admin -- <email> "<Full Name>" [--force]');
  process.exit(1);
}

const admins = await col('users').where('role', '==', 'admin').where('status', '==', 'active').limit(1).get();
if (!admins.empty && !force) {
  console.error(`Project ${projectId()} already has an active administrator. Create further accounts in the app, or pass --force.`);
  process.exit(1);
}

const existing = await auth().getUserByEmail(email).catch(() => null);
const uid = existing?.uid ?? (await auth().createUser({ email, displayName: fullName.trim() })).uid;
const now = Date.now();
const record = await load('users', uid);
const user: UserDoc = {
  uid, fullName: fullName.trim(), email, role: 'admin', status: 'active',
  studentId: null, staffNo: record?.staffNo ?? null, departmentId: record?.departmentId ?? null, phone: record?.phone ?? null,
  createdAt: record?.createdAt ?? now, updatedAt: now,
};
await ref('users', uid).set(user);
await auth().updateUser(uid, { disabled: false });
if (!(await load('settings', SETTINGS_DOC))) await ref('settings', SETTINGS_DOC).set(defaultSettings(now));

console.log(`Administrator ${email} is ready in project ${projectId()} (${existing ? 'existing account adopted' : 'account created'}).`);
console.log('Set-password link (shown once; treat it like a password):');
console.log(await setupLink(email));

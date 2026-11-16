/**
 * Creates the first administrator, who is the master administrator (owner).
 * With --force on a project that already has one, the master role moves to this account.
 *   npm run bootstrap:admin -- <email> "<Full Name>" [--force]
 * Uses the emulators when their env vars are set, FIREBASE_SERVICE_ACCOUNT otherwise.
 */
import { SETTINGS_DOC, type UserDoc } from '../shared/models';
import { auth, db, projectId } from '../server/admin';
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

const [admins, owners] = await Promise.all([
  col('users').where('role', '==', 'admin').where('status', '==', 'active').limit(1).get(),
  col('users').where('owner', '==', true).get(),
]);
if ((!admins.empty || !owners.empty) && !force) {
  console.error(`Project ${projectId()} already has ${owners.empty ? 'an active administrator' : 'a master administrator'}. Create further accounts in the app, use scripts/set-owner.ts, or pass --force (which moves the master role to this account).`);
  process.exit(1);
}

const existing = await auth().getUserByEmail(email).catch(() => null);
const uid = existing?.uid ?? (await auth().createUser({ email, displayName: fullName.trim() })).uid;
const now = Date.now();
const record = await load('users', uid);
const user: UserDoc = {
  uid, fullName: fullName.trim(), email, role: 'admin', owner: true, status: 'active',
  studentId: null, staffNo: record?.staffNo ?? null, departmentId: record?.departmentId ?? null, phone: record?.phone ?? null,
  createdAt: record?.createdAt ?? now, updatedAt: now,
};
const batch = db().batch();
for (const doc of owners.docs) if (doc.id !== uid) batch.update(doc.ref, { owner: false, updatedAt: now });
batch.set(ref('users', uid), user);
await batch.commit();
await auth().updateUser(uid, { disabled: false });
if (!(await load('settings', SETTINGS_DOC))) await ref('settings', SETTINGS_DOC).set(defaultSettings(now));

console.log(`Master administrator ${email} is ready in project ${projectId()} (${existing ? 'existing account adopted' : 'account created'}).`);
console.log('Set-password link (shown once; treat it like a password):');
console.log(await setupLink(email));

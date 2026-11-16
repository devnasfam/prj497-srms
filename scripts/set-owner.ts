/**
 * Makes an existing active administrator the master administrator (owner) and clears the flag on anyone else.
 *   npx tsx scripts/set-owner.ts <email>
 * Uses the emulators when their env vars are set, FIREBASE_SERVICE_ACCOUNT otherwise.
 */
import type { UserDoc } from '../shared/models';
import { db, projectId } from '../server/admin';
import { loadLocalEnv } from '../server/env';
import { col } from '../server/store';

loadLocalEnv();
const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes('@')) {
  console.error('Usage: npx tsx scripts/set-owner.ts <email>');
  process.exit(1);
}

const now = Date.now();
const name = await db().runTransaction(async (tx) => {
  const [matches, owners] = await Promise.all([tx.get(col('users').where('email', '==', email)), tx.get(col('users').where('owner', '==', true))]);
  const target = matches.docs[0];
  const user = target?.data() as UserDoc | undefined;
  if (!target || !user) throw new Error(`No account with the email ${email}.`);
  if (user.role !== 'admin' || user.status !== 'active') throw new Error(`${email} is not an active administrator (role ${user.role}, status ${user.status}).`);
  for (const doc of owners.docs) if (doc.id !== target.id) tx.update(doc.ref, { owner: false, updatedAt: now });
  tx.update(target.ref, { owner: true, updatedAt: now });
  return user.fullName;
}).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});

console.log(`${name} (${email}) is now the master administrator of project ${projectId()}.`);

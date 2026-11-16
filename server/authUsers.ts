/** Firebase Auth side of an account: creation without a password, and the set-password link. */
import { auth } from './admin';
import { conflict } from './errors';

const authCode = (error: unknown) => String((error as { code?: unknown })?.code ?? '');

/** Creates the Auth user, runs `write`, and removes the Auth user again if `write` fails. */
export async function withNewAuthUser<T>(email: string, fullName: string, write: (uid: string) => Promise<T>): Promise<T> {
  let uid: string;
  try {
    uid = (await auth().createUser({ email, displayName: fullName })).uid;
  } catch (error) {
    if (authCode(error) === 'auth/email-already-exists') throw conflict(`An account already uses ${email}.`);
    throw error;
  }
  try {
    return await write(uid);
  } catch (error) {
    await auth().deleteUser(uid).catch(() => console.error(`[api] could not roll back the Auth user ${uid}`));
    throw error;
  }
}

/** A link to the app's own page; only the one-time code comes from Firebase. Never log the result. */
export async function setupLink(email: string): Promise<string> {
  const code = new URL(await auth().generatePasswordResetLink(email)).searchParams.get('oobCode');
  if (!code) throw new Error('Firebase returned a password link without a code.');
  const appUrl = (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
  return `${appUrl}/auth/action?mode=resetPassword&oobCode=${encodeURIComponent(code)}`;
}

/**
 * Admin SDK initialisation. Against the emulators it needs no credential;
 * anywhere else it requires FIREBASE_SERVICE_ACCOUNT and fails closed.
 */
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

const EMULATOR_PROJECT = 'demo-prj497';

export const usingEmulators = () => Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);

function serviceAccount(): { project_id: string; client_email: string; private_key: string } {
  const encoded = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!encoded) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set. It must hold the base64 of the service account JSON.');
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
    if (typeof parsed.project_id === 'string' && typeof parsed.client_email === 'string' && typeof parsed.private_key === 'string') return parsed;
  } catch {
    // Fall through: the value is never echoed.
  }
  throw new Error('FIREBASE_SERVICE_ACCOUNT is not the base64 of a service account JSON.');
}

function init(): App {
  if (usingEmulators()) {
    // Both emulators or neither: a half-emulated process would write test data to a real service.
    if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      throw new Error('Set both FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST, or neither.');
    }
    return initializeApp({ projectId: process.env.GCLOUD_PROJECT || EMULATOR_PROJECT });
  }
  const account = serviceAccount();
  return initializeApp({
    projectId: account.project_id,
    credential: cert({ projectId: account.project_id, clientEmail: account.client_email, privateKey: account.private_key }),
  });
}

const app = () => getApps()[0] ?? init();

export const db = (): Firestore => getFirestore(app());
export const auth = (): Auth => getAuth(app());
export const projectId = (): string => String(app().options.projectId);

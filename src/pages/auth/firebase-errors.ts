import { FirebaseError } from 'firebase/app';

const MESSAGES: Record<string, string> = {
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'The sign-in service could not be reached. Check your connection and try again.',
  'auth/weak-password': 'Choose a stronger password.',
  'auth/requires-recent-login': 'For your security, sign out, sign in again, then retry.',
};

/**
 * One wording for every credential failure, so the page never reveals whether
 * an email has an account or whether an account is disabled.
 */
export function authErrorMessage(error: unknown, fallback = 'The email or password is not correct.'): string {
  return (error instanceof FirebaseError && MESSAGES[error.code]) || fallback;
}

export const isNetworkError = (error: unknown) => error instanceof FirebaseError && error.code === 'auth/network-request-failed';

export const PASSWORD_MIN = 10;
export const PASSWORD_HINT = `At least ${PASSWORD_MIN} characters.`;

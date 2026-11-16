import { signOut } from 'firebase/auth';
import type { ActionInput, ActionName, ActionOutput, ApiErrorCode, ApiResponse } from '@shared/actions';
import { auth } from './firebase';
import { navigateTo } from './navigate';

export class ApiError extends Error {
  code: ApiErrorCode;
  details: string[];
  constructor(code: ApiErrorCode, message: string, details: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
  }
}

async function sessionExpired(): Promise<never> {
  await signOut(auth).catch(() => undefined);
  navigateTo('/session-expired');
  throw new ApiError('unauthenticated', 'Your session has ended. Sign in again.');
}

/**
 * The only way the browser changes data: POST /api { action, input } with a
 * fresh ID token. Resolves with the action's data or throws ApiError.
 */
export async function callAction<N extends ActionName>(action: N, input: ActionInput<N>): Promise<ActionOutput<N>> {
  const user = auth.currentUser;
  if (!user) return sessionExpired();

  let body: ApiResponse<ActionOutput<N>>;
  try {
    const token = await user.getIdToken();
    const response = await fetch('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, input }),
    });
    body = (await response.json()) as ApiResponse<ActionOutput<N>>;
  } catch {
    throw new ApiError('internal', 'The server could not be reached. Check your connection and try again.');
  }

  if (body.ok) return body.data;
  if (body.error.code === 'unauthenticated') return sessionExpired();
  if (body.error.code === 'account_inactive') navigateTo('/suspended');
  throw new ApiError(body.error.code, body.error.message, body.error.details);
}

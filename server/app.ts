/**
 * The one action pipeline. Every write in the system passes through
 * `execute`, in the order the architecture document fixes:
 * token -> users/{uid} -> status -> permission -> input -> handler -> audit.
 *
 * One exception, for student self-registration: an action whose permission is
 * `null` is for an account that has NO users document yet. It needs a verified
 * email on the ID token instead of a role.
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ACTIONS, type ActionName, type ApiResponse } from '../shared/actions';
import { can } from '../shared/permissions';
import { auth } from './admin';
import { writeAudit } from './audit';
import { ApiError, HTTP_STATUS, conflict, forbidden, invalid } from './errors';
import { HANDLERS } from './registry';
import { load } from './store';
import type { UserDoc } from '../shared/models';
import type { Ctx, Handler } from './types';

export interface ApiRequest {
  method: string;
  headers: Record<string, string | string[] | undefined>;
  body: unknown;
}
export interface ApiResult {
  status: number;
  body: ApiResponse<unknown>;
}

const envelope = z.strictObject({ action: z.string(), input: z.unknown() });
const isAction = (name: string): name is ActionName => Object.hasOwn(ACTIONS, name);

/** What the verified ID token says about the caller. */
interface Caller {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

async function verifyToken(headers: ApiRequest['headers']): Promise<Caller> {
  const header = [headers.authorization ?? headers.Authorization].flat()[0];
  const token = header?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new ApiError('unauthenticated', 'Sign in to continue.');
  try {
    const claims = await auth().verifyIdToken(token);
    return { uid: claims.uid, email: claims.email ?? null, emailVerified: claims.email_verified === true, name: typeof claims.name === 'string' ? claims.name : null };
  } catch (error) {
    // The Auth emulator looks the user up on every verification; production does not. Same answer either way.
    if ((error as { code?: unknown })?.code === 'auth/user-disabled') throw new ApiError('account_inactive', 'This account is not active.');
    throw new ApiError('unauthenticated', 'Your session is not valid. Sign in again.');
  }
}

/**
 * The acting record for a permission-null action: the caller is not in the system yet,
 * so there is no role to check. It exists only so the handler and the audit log know who asked.
 */
function applicant(caller: Caller, existing: UserDoc | null, now: number): UserDoc {
  if (existing) throw conflict('This account is already set up.');
  if (!caller.emailVerified || !caller.email) throw forbidden('Verify your email first.');
  return {
    uid: caller.uid, fullName: caller.name ?? caller.email, email: caller.email, role: 'student', status: 'active',
    studentId: null, staffNo: null, departmentId: null, phone: null, createdAt: now, updatedAt: now,
  };
}

async function execute(caller: Caller, body: unknown, requestId: string): Promise<unknown> {
  const now = Date.now();
  const record = await load('users', caller.uid);
  const request = envelope.safeParse(body);
  const name = request.success && isAction(request.data.action) ? request.data.action : null;
  const permission = name ? ACTIONS[name].permission : undefined;

  let actor: UserDoc;
  if (name && permission === null) {
    actor = applicant(caller, record, now);
  } else {
    if (!record) throw forbidden('This account has no record in the system.');
    if (record.status !== 'active') throw new ApiError('account_inactive', `This account is ${record.status}.`);
    actor = record;
  }
  if (!request.success || !name) throw invalid('Unknown action.');
  if (permission && !can(actor.role, permission)) throw forbidden('Your role does not allow this action.');

  const input = ACTIONS[name].input.safeParse(request.data.input);
  if (!input.success) {
    throw invalid('Some of the information sent is not valid.', input.error.issues.map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`));
  }

  const ctx: Ctx = { actor, requestId, now };
  // The registry is typed per action; the name and the parsed input are correlated by construction above.
  const { data, audit } = await (HANDLERS[name] as Handler<ActionName>)(input.data as never, ctx);
  await writeAudit(name, ctx, audit);
  return data;
}

async function respond(requestId: string, run: () => Promise<unknown>): Promise<ApiResult> {
  try {
    return { status: 200, body: { ok: true, data: await run() } };
  } catch (error) {
    if (error instanceof ApiError) {
      const { code, message, details } = error;
      return { status: HTTP_STATUS[code], body: { ok: false, error: details ? { code, message, details } : { code, message } } };
    }
    console.error(`[api] request ${requestId} failed:`, error instanceof Error ? (error.stack ?? error.message) : String(error));
    return { status: 500, body: { ok: false, error: { code: 'internal', message: `Something went wrong on the server. Reference: ${requestId}` } } };
  }
}

/** Framework-free entry: the dev server and the Vercel function both call this. */
export function handle(request: ApiRequest): Promise<ApiResult> {
  const requestId = randomUUID();
  return respond(requestId, async () => {
    if (request.method !== 'POST') throw invalid('Use POST.');
    return execute(await verifyToken(request.headers), request.body, requestId);
  });
}

/** For tests and scripts: run an action as a known uid, skipping only the token check. */
export function runAs(uid: string, action: ActionName, input: unknown): Promise<ApiResult> {
  const requestId = randomUUID();
  return respond(requestId, () => execute({ uid, email: null, emailVerified: false, name: null }, { action, input }, requestId));
}

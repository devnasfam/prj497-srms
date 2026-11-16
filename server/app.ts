/**
 * The one action pipeline. Every write in the system passes through
 * `execute`, in the order the architecture document fixes:
 * token -> users/{uid} -> status -> permission -> input -> handler -> audit.
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ACTIONS, type ActionName, type ApiResponse } from '../shared/actions';
import { can } from '../shared/permissions';
import { auth } from './admin';
import { writeAudit } from './audit';
import { ApiError, HTTP_STATUS, forbidden, invalid } from './errors';
import { HANDLERS } from './registry';
import { load } from './store';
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

async function verifyToken(headers: ApiRequest['headers']): Promise<string> {
  const header = [headers.authorization ?? headers.Authorization].flat()[0];
  const token = header?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new ApiError('unauthenticated', 'Sign in to continue.');
  try {
    return (await auth().verifyIdToken(token)).uid;
  } catch (error) {
    // The Auth emulator looks the user up on every verification; production does not. Same answer either way.
    if ((error as { code?: unknown })?.code === 'auth/user-disabled') throw new ApiError('account_inactive', 'This account is not active.');
    throw new ApiError('unauthenticated', 'Your session is not valid. Sign in again.');
  }
}

async function execute(uid: string, body: unknown, requestId: string): Promise<unknown> {
  const actor = await load('users', uid);
  if (!actor) throw forbidden('This account has no record in the system.');
  if (actor.status !== 'active') throw new ApiError('account_inactive', `This account is ${actor.status}.`);

  const request = envelope.safeParse(body);
  if (!request.success || !isAction(request.data.action)) throw invalid('Unknown action.');
  const name = request.data.action;
  if (!can(actor.role, ACTIONS[name].permission)) throw forbidden('Your role does not allow this action.');

  const input = ACTIONS[name].input.safeParse(request.data.input);
  if (!input.success) {
    throw invalid('Some of the information sent is not valid.', input.error.issues.map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`));
  }

  const ctx: Ctx = { actor, requestId, now: Date.now() };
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
  return respond(requestId, () => execute(uid, { action, input }, requestId));
}

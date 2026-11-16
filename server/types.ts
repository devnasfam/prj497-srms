import type { z } from 'zod';
import type { ACTIONS, ActionName, ActionOutput } from '../shared/actions';
import type { UserDoc } from '../shared/models';

/** What every handler knows about the request: who is acting, and when. */
export interface Ctx {
  actor: UserDoc;
  requestId: string;
  now: number;
}

/** What a handler reports for the audit log. The pipeline adds actor, action, scope, time. */
export interface AuditNote {
  targetType: string;
  targetId: string;
  summary: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  reason?: string;
}

export type Input<N extends ActionName> = z.output<(typeof ACTIONS)[N]['input']>;
export type Handler<N extends ActionName> = (input: Input<N>, ctx: Ctx) => Promise<{ data: ActionOutput<N>; audit: AuditNote }>;
export type Handlers<N extends ActionName> = { [K in N]: Handler<K> };

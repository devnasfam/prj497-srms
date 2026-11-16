/** The audit log. Written by the pipeline after every successful action. */
import type { ActionName } from '../shared/actions';
import type { AuditLogDoc, AuditScope } from '../shared/models';
import { col } from './store';
import type { AuditNote, Ctx } from './types';

export const AUDIT_SCOPE: Record<ActionName, AuditScope> = {
  'users.create': 'accounts',
  'users.setStatus': 'accounts',
  'users.setRole': 'accounts',
  'users.transferOwnership': 'accounts',
  'users.setupLink': 'accounts',
  'profile.update': 'accounts',
  'students.create': 'accounts',
  'students.update': 'accounts',
  'students.import': 'accounts',
  'signup.submit': 'accounts',
  'signups.decide': 'accounts',
  'departments.save': 'academic',
  'programmes.save': 'academic',
  'sessions.save': 'academic',
  'semesters.save': 'academic',
  'semesters.setCurrent': 'academic',
  'courses.save': 'academic',
  'offerings.create': 'academic',
  'offerings.assignLecturers': 'academic',
  'registrations.add': 'academic',
  'registrations.remove': 'academic',
  'settings.update': 'settings',
  'results.saveDraft': 'results',
  'results.submit': 'results',
  'results.startReview': 'results',
  'results.approve': 'results',
  'results.return': 'results',
  'results.publish': 'results',
  'corrections.request': 'results',
  'corrections.decide': 'results',
};

export function auditDoc(id: string, action: ActionName, ctx: Ctx, note: AuditNote): AuditLogDoc {
  return {
    id,
    actorUid: ctx.actor.uid,
    actorName: ctx.actor.fullName,
    actorRole: ctx.actor.role,
    action,
    scope: AUDIT_SCOPE[action],
    targetType: note.targetType,
    targetId: note.targetId,
    summary: note.summary,
    before: note.before ?? null,
    after: note.after ?? null,
    reason: note.reason?.trim() || null,
    requestId: ctx.requestId,
    at: ctx.now,
  };
}

export async function writeAudit(action: ActionName, ctx: Ctx, note: AuditNote): Promise<void> {
  const target = col('auditLogs').doc();
  await target.set(auditDoc(target.id, action, ctx, note));
}

/** Only the fields that differ, so an audit entry stays small. `updatedAt` is never interesting. */
export function changes<T extends object>(before: T, after: T): { before: Record<string, unknown>; after: Record<string, unknown> } {
  const out = { before: {} as Record<string, unknown>, after: {} as Record<string, unknown> };
  for (const key of Object.keys(after) as (keyof T & string)[]) {
    if (key === 'updatedAt' || JSON.stringify(before[key]) === JSON.stringify(after[key])) continue;
    out.before[key] = before[key] ?? null;
    out.after[key] = after[key];
  }
  return out;
}

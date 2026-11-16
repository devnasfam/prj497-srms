/**
 * The result-batch state machine. One table decides every transition; the
 * server refuses anything that is not a row here, and the UI reads the same
 * table to decide which buttons exist.
 *
 *   draft -> submitted -> under_review -> approved -> published
 *                              |
 *                              v
 *                          returned -> submitted (resubmission, new version)
 */
import type { Role } from './models';

export const BATCH_STATUSES = ['draft', 'submitted', 'under_review', 'returned', 'approved', 'published'] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export const BATCH_STATUS_LABEL: Record<BatchStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under review',
  returned: 'Returned',
  approved: 'Approved',
  published: 'Published',
};

export const BATCH_ACTIONS = ['submit', 'start_review', 'approve', 'return', 'publish'] as const;
export type BatchAction = (typeof BATCH_ACTIONS)[number];

interface Transition {
  from: readonly BatchStatus[];
  to: BatchStatus;
  role: Role;
}

export const TRANSITIONS: Record<BatchAction, Transition> = {
  submit: { from: ['draft', 'returned'], to: 'submitted', role: 'lecturer' },
  start_review: { from: ['submitted'], to: 'under_review', role: 'exam_officer' },
  approve: { from: ['under_review'], to: 'approved', role: 'exam_officer' },
  return: { from: ['under_review'], to: 'returned', role: 'exam_officer' },
  publish: { from: ['approved'], to: 'published', role: 'admin' },
};

export type TransitionCheck = { ok: true; to: BatchStatus } | { ok: false; reason: string };

export function checkTransition(status: BatchStatus, action: BatchAction, role: Role): TransitionCheck {
  const transition = TRANSITIONS[action];
  if (transition.role !== role) return { ok: false, reason: `Only a ${transition.role.replace('_', ' ')} can ${action.replace('_', ' ')} a result batch.` };
  if (!transition.from.includes(status)) {
    return { ok: false, reason: `A batch that is ${BATCH_STATUS_LABEL[status].toLowerCase()} cannot be moved to ${BATCH_STATUS_LABEL[transition.to].toLowerCase()}.` };
  }
  return { ok: true, to: transition.to };
}

/** Scores are editable only while the lecturer holds the batch. */
export const EDITABLE_STATUSES: readonly BatchStatus[] = ['draft', 'returned'];
export const canEditScores = (status: BatchStatus) => EDITABLE_STATUSES.includes(status);

/** Registrations may change only before the first submission. */
export const canChangeRegistrations = (status: BatchStatus) => status === 'draft';

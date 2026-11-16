import type { OfferingDoc, ResultDoc } from '../../shared/models';
import { BATCH_STATUS_LABEL, canEditScores, checkTransition, TRANSITIONS, type BatchAction } from '../../shared/workflow';
import { db } from '../admin';
import { assertAssigned, loadBatch, writeBatch, type Batch } from '../batch';
import { batchStats, scoreFields } from '../build';
import { conflict, invalid } from '../errors';
import { rebuildSummariesFor } from '../summaries';
import type { AuditNote, Ctx, Handlers } from '../types';

interface Change {
  offering: Partial<OfferingDoc>;
  row?: (row: ResultDoc) => Partial<ResultDoc>;
}

/**
 * Every workflow step: one transaction re-reads the batch, asks the state
 * machine, and writes the offering and all its rows together.
 * `moved` is false only for a repeated publish, which changes nothing.
 */
async function move(ctx: Ctx, offeringId: string, action: BatchAction, plan: (batch: Batch) => Change): Promise<{ batch: Batch; moved: boolean }> {
  return db().runTransaction(async (tx) => {
    const batch = await loadBatch(tx, offeringId);
    if (TRANSITIONS[action].role === 'lecturer') assertAssigned(batch.offering.lecturerUids, ctx.actor);
    if (action === 'publish' && batch.offering.status === 'published') return { batch, moved: false };
    const check = checkTransition(batch.offering.status, action, ctx.actor.role);
    if (!check.ok) throw conflict(check.reason);

    const change = plan(batch);
    const state = { status: check.to, updatedAt: ctx.now };
    writeBatch(tx, batch, { ...change.offering, ...state }, (row) => ({ ...change.row?.(row), ...state }));
    return { batch, moved: true };
  });
}

const note = (batch: Batch, summary: string, extra: Partial<AuditNote> = {}): AuditNote => ({
  targetType: 'offering', targetId: batch.offering.id,
  summary: `${summary} ${batch.offering.courseCode}, ${batch.offering.semesterName} ${batch.offering.sessionName}.`,
  before: { status: batch.offering.status }, ...extra,
});

const reviewed = (ctx: Ctx, comment: string) => ({ reviewedAt: ctx.now, reviewedBy: ctx.actor.uid, reviewedByName: ctx.actor.fullName, reviewComment: comment || null });

export const results: Handlers<'results.saveDraft' | 'results.submit' | 'results.startReview' | 'results.approve' | 'results.return' | 'results.publish'> = {
  'results.saveDraft': async (input, ctx) => {
    const batch = await db().runTransaction(async (tx) => {
      const batch = await loadBatch(tx, input.offeringId);
      assertAssigned(batch.offering.lecturerUids, ctx.actor);
      if (!canEditScores(batch.offering.status)) throw conflict(`Scores cannot be edited while the batch is ${BATCH_STATUS_LABEL[batch.offering.status].toLowerCase()}.`);

      const entries = new Map(input.rows.map((row) => [row.studentId, row]));
      const registered = new Set(batch.rows.map((row) => row.studentId));
      const problems = input.rows.filter((row) => !registered.has(row.studentId)).map((row) => `${row.studentId}: not registered for this course.`);
      if (entries.size !== input.rows.length) problems.push('A student appears more than once.');

      const edited = batch.rows.filter((row) => entries.has(row.studentId));
      const patches = new Map(edited.map((row) => {
        const { computed, fields } = scoreFields(entries.get(row.studentId)!, batch.offering);
        problems.push(...computed.errors.map((error) => `${row.regNo}: ${error}`));
        return [row.id, { ...fields, enteredBy: ctx.actor.uid, updatedAt: ctx.now }];
      }));
      if (problems.length) throw invalid('Some scores cannot be saved.', problems);

      writeBatch(tx, { offering: batch.offering, rows: edited }, { updatedAt: ctx.now }, (row) => patches.get(row.id)!);
      return batch;
    });
    return { data: { saved: input.rows.length }, audit: { targetType: 'offering', targetId: input.offeringId, summary: `Saved ${input.rows.length} draft scores for ${batch.offering.courseCode}.` } };
  },

  'results.submit': async (input, ctx) => {
    const { batch } = await move(ctx, input.offeringId, 'submit', ({ offering, rows }) => {
      if (rows.length === 0) throw conflict('No students are registered for this course.');
      const graded = new Map(rows.map((row) => [row.id, scoreFields(row, offering)]));
      const problems = rows.flatMap((row) => {
        const { computed } = graded.get(row.id)!;
        const errors = computed.errors.length || computed.complete ? computed.errors : ['the score is missing.'];
        return errors.map((error) => `${row.regNo}: ${error}`);
      });
      if (problems.length) throw invalid('Every student needs a complete, valid score or a remark before submission.', problems);

      const stats = batchStats(rows.map((row) => ({ ...row, ...graded.get(row.id)!.fields })), offering);
      return {
        offering: { version: offering.version + 1, stats, submittedAt: ctx.now, submittedBy: ctx.actor.uid, submittedByName: ctx.actor.fullName, reviewStartedAt: null },
        row: (row) => graded.get(row.id)!.fields,
      };
    });
    return { data: {}, audit: note(batch, `Submitted version ${batch.offering.version + 1} of the results for`, { after: { status: 'submitted', version: batch.offering.version + 1 } }) };
  },

  'results.startReview': async (input, ctx) => {
    const { batch } = await move(ctx, input.offeringId, 'start_review', () => ({ offering: { reviewStartedAt: ctx.now } }));
    return { data: {}, audit: note(batch, 'Started reviewing the results for', { after: { status: 'under_review' } }) };
  },

  'results.approve': async (input, ctx) => {
    const { batch } = await move(ctx, input.offeringId, 'approve', () => ({ offering: { ...reviewed(ctx, input.comment), approvedAt: ctx.now } }));
    return { data: {}, audit: note(batch, 'Approved the results for', { after: { status: 'approved' }, reason: input.comment }) };
  },

  'results.return': async (input, ctx) => {
    const { batch } = await move(ctx, input.offeringId, 'return', () => ({ offering: reviewed(ctx, input.comment) }));
    return { data: {}, audit: note(batch, 'Returned to the lecturer the results for', { after: { status: 'returned' }, reason: input.comment }) };
  },

  'results.publish': async (input, ctx) => {
    const { batch, moved } = await move(ctx, input.offeringId, 'publish', () => ({
      offering: { publishedAt: ctx.now, publishedBy: ctx.actor.uid, publishedByName: ctx.actor.fullName },
      row: () => ({ published: true, publishedAt: ctx.now }),
    }));
    await rebuildSummariesFor(batch.rows.map((row) => row.studentId), ctx.now);
    return { data: {}, audit: note(batch, moved ? 'Published the results for' : 'Rebuilt the summaries behind the published results for', { after: { status: 'published' } }) };
  },
};

import type { CorrectionDoc, ResultRevisionDoc } from '../../shared/models';
import { db } from '../admin';
import { assertAssigned, loadBatch } from '../batch';
import { batchStats, scoreFields, scoreSnapshot } from '../build';
import { conflict, invalid, notFound } from '../errors';
import { rebuildSummaries } from '../summaries';
import { col, need, ref } from '../store';
import type { Handlers } from '../types';

export const corrections: Handlers<'corrections.request' | 'corrections.decide'> = {
  'corrections.request': async ({ resultId, reason, ...entry }, ctx) => {
    const target = col('corrections').doc();
    const correction = await db().runTransaction(async (tx) => {
      const result = await need('results', resultId, 'The result', tx);
      assertAssigned(result.lecturerUids, ctx.actor);
      if (!result.published) throw conflict('Only a published result can be corrected. Edit the draft instead.');
      const offering = await need('offerings', result.offeringId, 'The course offering', tx);
      const pending = await tx.get(col('corrections').where('resultId', '==', resultId).where('status', '==', 'pending').limit(1));
      if (!pending.empty) throw conflict('This result already has a correction awaiting a decision.');

      const { computed, fields } = scoreFields(entry, offering);
      if (!computed.complete) throw invalid('The proposed score is not valid.', computed.errors.length ? computed.errors : ['Enter both scores, or a remark.']);
      const original = scoreSnapshot(result);
      const proposed = scoreSnapshot(fields);
      if (JSON.stringify(original) === JSON.stringify(proposed)) throw invalid('The proposed score is the same as the published one.');

      const doc: CorrectionDoc = {
        id: target.id, resultId, offeringId: result.offeringId, studentId: result.studentId, studentName: result.studentName, regNo: result.regNo,
        courseCode: result.courseCode, courseTitle: result.courseTitle, lecturerUids: result.lecturerUids,
        original, proposed, reason, requestedBy: ctx.actor.uid, requestedByName: ctx.actor.fullName, requestedAt: ctx.now,
        status: 'pending', reviewedBy: null, reviewedByName: null, reviewComment: null, reviewedAt: null,
      };
      tx.create(target, doc);
      return doc;
    });
    return {
      data: { id: target.id },
      audit: { targetType: 'correction', targetId: target.id, summary: `Requested a correction to ${correction.courseCode} for ${correction.regNo}.`, before: { ...correction.original }, after: { ...correction.proposed }, reason },
    };
  },

  'corrections.decide': async (input, ctx) => {
    const correction = await db().runTransaction(async (tx) => {
      const correction = await need('corrections', input.correctionId, 'The correction request', tx);
      if (correction.status !== 'pending') throw conflict(`This correction was already ${correction.status}.`);
      const batch = await loadBatch(tx, correction.offeringId);
      const result = batch.rows.find((row) => row.id === correction.resultId);
      if (!result) throw notFound('The result');

      if (input.approve) {
        // Recomputed from the offering's snapshots; the stored proposal's total is not trusted.
        const corrected = { ...result, ...scoreFields(correction.proposed, batch.offering).fields, version: result.version + 1, updatedAt: ctx.now };
        const revision: ResultRevisionDoc = {
          version: result.version, ca: result.ca, exam: result.exam, remark: result.remark, total: result.total, grade: result.grade, point: result.point,
          correctionId: correction.id, replacedAt: ctx.now, replacedBy: ctx.actor.uid,
        };
        tx.create(ref('results', result.id).collection('revisions').doc(String(result.version)), revision);
        tx.set(ref('results', result.id), corrected);
        tx.update(ref('offerings', batch.offering.id), {
          stats: batchStats(batch.rows.map((row) => (row.id === result.id ? corrected : row)), batch.offering),
          updatedAt: ctx.now,
        });
      }
      tx.update(ref('corrections', correction.id), {
        status: input.approve ? 'approved' : 'rejected',
        reviewedBy: ctx.actor.uid, reviewedByName: ctx.actor.fullName, reviewComment: input.comment || null, reviewedAt: ctx.now,
      });
      return correction;
    });
    if (input.approve) await rebuildSummaries(correction.studentId, ctx.now);
    return {
      data: {},
      audit: {
        targetType: 'correction', targetId: correction.id,
        summary: `${input.approve ? 'Approved' : 'Rejected'} the correction to ${correction.courseCode} for ${correction.regNo}.`,
        before: { ...correction.original }, after: input.approve ? { ...correction.proposed } : undefined, reason: input.comment,
      },
    };
  },
};

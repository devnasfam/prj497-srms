/** An offering and its result rows, read and written together inside one transaction. */
import type { Transaction } from 'firebase-admin/firestore';
import type { OfferingDoc, ResultDoc, UserDoc } from '../shared/models';
import { forbidden } from './errors';
import { col, need, ref } from './store';

export interface Batch {
  offering: OfferingDoc;
  rows: ResultDoc[];
}

export async function loadBatch(tx: Transaction, offeringId: string): Promise<Batch> {
  const offering = await need('offerings', offeringId, 'The course offering', tx);
  const snap = await tx.get(col('results').where('offeringId', '==', offeringId));
  return { offering, rows: snap.docs.map((doc) => doc.data() as ResultDoc) };
}

export function writeBatch(tx: Transaction, batch: Batch, offering: Partial<OfferingDoc>, row: (row: ResultDoc) => Partial<ResultDoc>): void {
  tx.update(ref('offerings', batch.offering.id), offering);
  for (const result of batch.rows) tx.update(ref('results', result.id), row(result));
}

export function assertAssigned(lecturerUids: readonly string[], actor: UserDoc): void {
  if (!lecturerUids.includes(actor.uid)) throw forbidden('You are not assigned to this course offering.');
}

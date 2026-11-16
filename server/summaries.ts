/** Rebuilds one student's summaries from their published results. */
import type { ResultDoc } from '../shared/models';
import { db } from './admin';
import { summaryDocs } from './build';
import { col, needSettings, pool, ref } from './store';

export async function rebuildSummaries(studentId: string, now: number): Promise<void> {
  // A transaction, so two batches published at once cannot leave the older reading on top.
  await db().runTransaction(async (tx) => {
    const settings = await needSettings(tx);
    const snap = await tx.get(col('results').where('studentId', '==', studentId).where('published', '==', true));
    const published = snap.docs.map((doc) => doc.data() as ResultDoc);
    for (const summary of summaryDocs(published, settings, now)) tx.set(ref('summaries', summary.id), summary);
  });
}

export const rebuildSummariesFor = (studentIds: readonly string[], now: number) => pool(studentIds, 8, (id) => rebuildSummaries(id, now));

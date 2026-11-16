import { orderBy, where } from 'firebase/firestore';
import { COLLECTIONS, MAX_CLASS_SIZE, type OfferingDoc, type ResultDoc } from '@shared/models';
import { REMARK_LABEL, type Remark } from '@shared/grading';
import { useProfile } from '@/auth/context';
import { listDocs, useAsync } from '@/lib/data';
import { EMPTY } from '@/lib/format';

/** Every offering assigned to the signed-in lecturer, newest semester first. */
export function useMyOfferings() {
  const { uid } = useProfile();
  return useAsync(`lecturer-offerings:${uid}`, async () => {
    const page = await listDocs<OfferingDoc>(
      COLLECTIONS.offerings,
      [where('lecturerUids', 'array-contains', uid), orderBy('semesterOrder', 'desc')],
      { pageSize: 200 },
    );
    return page.items;
  });
}

/** The results of one of my offerings, sorted by registration number. A null id means "not ready". */
export function useOfferingResults(offeringId: string | null) {
  const { uid } = useProfile();
  return useAsync(offeringId ? `lecturer-results:${uid}:${offeringId}` : null, async () => {
    const page = await listDocs<ResultDoc>(
      COLLECTIONS.results,
      [where('lecturerUids', 'array-contains', uid), where('offeringId', '==', offeringId)],
      { pageSize: MAX_CLASS_SIZE },
    );
    return page.items.sort((a, b) => a.regNo.localeCompare(b.regNo));
  });
}

export const courseLabel = (offering: Pick<OfferingDoc, 'courseCode' | 'courseTitle'>) => `${offering.courseCode} ${offering.courseTitle}`;
export const periodLabel = (offering: Pick<OfferingDoc, 'sessionName' | 'semesterName'>) => `${offering.sessionName}, ${offering.semesterName}`;
export const remarkText = (remark: Remark) => (remark === 'none' ? EMPTY : REMARK_LABEL[remark]);

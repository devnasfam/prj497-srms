import { where } from 'firebase/firestore';
import { REMARK_CODE } from '@shared/grading';
import { COLLECTIONS, type RegistrationDoc, type ResultDoc, type SummaryDoc } from '@shared/models';
import { useProfile } from '@/auth/context';
import { listDocs, useAsync } from '@/lib/data';
import { EMPTY } from '@/lib/format';

export interface SemesterOption {
  id: string;
  label: string;
  order: number;
}

export interface StudentData {
  registrations: RegistrationDoc[];
  /** Published results only: the rules allow nothing else. */
  results: ResultDoc[];
  /** Oldest first. */
  summaries: SummaryDoc[];
  /** Newest first, from summaries and registrations. */
  semesters: SemesterOption[];
  latest: SummaryDoc | null;
}

export const semesterLabel = (row: { sessionName: string; semesterName: string }) => `${row.sessionName} ${row.semesterName}`;
const byCode = (a: { courseCode: string }, b: { courseCode: string }) => a.courseCode.localeCompare(b.courseCode);

/** Everything a student may read about their own record, in three bounded queries. */
export function useStudentData() {
  const { uid } = useProfile();
  return useAsync<StudentData>(`student-data:${uid}`, async () => {
    const mine = where('studentUid', '==', uid);
    const [regs, res, sums] = await Promise.all([
      listDocs<RegistrationDoc>(COLLECTIONS.registrations, [mine], { pageSize: 200 }),
      listDocs<ResultDoc>(COLLECTIONS.results, [mine, where('published', '==', true)], { pageSize: 200 }),
      listDocs<SummaryDoc>(COLLECTIONS.summaries, [mine], { pageSize: 50 }),
    ]);
    const summaries = [...sums.items].sort((a, b) => a.semesterOrder - b.semesterOrder);
    const seen = new Map<string, SemesterOption>();
    for (const row of [...summaries, ...regs.items]) {
      if (!seen.has(row.semesterId)) seen.set(row.semesterId, { id: row.semesterId, label: semesterLabel(row), order: row.semesterOrder });
    }
    return {
      registrations: [...regs.items].sort(byCode),
      results: [...res.items].sort(byCode),
      summaries,
      semesters: [...seen.values()].sort((a, b) => b.order - a.order),
      latest: summaries[summaries.length - 1] ?? null,
    };
  });
}

/** A result with a remark (absent, incomplete ...) shows its code instead of a grade. */
export const gradeText = (row: ResultDoc) => (row.remark !== 'none' ? REMARK_CODE[row.remark] : (row.grade ?? EMPTY));

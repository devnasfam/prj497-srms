/** Small shared reads and helpers for the admin offerings, results, analytics and reports pages. */
import { orderBy, where } from 'firebase/firestore';
import type { ScoreStats } from '@shared/analytics';
import type { GradingScheme } from '@shared/grading';
import { COLLECTIONS, type DepartmentDoc, type OfferingDoc, type SemesterDoc, type UserDoc } from '@shared/models';
import type { BatchStatus } from '@shared/workflow';
import { listDocs, useAsync } from '@/lib/data';

export const LIST_LIMIT = 200;

export const semesterLabel = (s: { sessionName: string; name?: string; semesterName?: string }) =>
  `${s.sessionName} ${s.name ?? s.semesterName ?? ''}`.trim();

/** Every semester, newest first. */
export function useSemesters() {
  return useAsync('admin:semesters', async () => {
    const page = await listDocs<SemesterDoc>(COLLECTIONS.semesters, [orderBy('order', 'desc')], { pageSize: 60 });
    return page.items;
  });
}

export const semesterOptions = (semesters: SemesterDoc[] | undefined) =>
  (semesters ?? []).map((s) => ({ value: s.id, label: semesterLabel(s) }));

export function useDepartments() {
  return useAsync('admin:departments', async () => {
    const page = await listDocs<DepartmentDoc>(COLLECTIONS.departments, [orderBy('name')], { pageSize: LIST_LIMIT });
    return page.items;
  });
}

export function useLecturers(enabled = true) {
  return useAsync(enabled ? 'admin:lecturers' : null, async () => {
    const page = await listDocs<UserDoc>(COLLECTIONS.users, [where('role', '==', 'lecturer')], { pageSize: LIST_LIMIT });
    return page.items.filter((u) => u.status === 'active').sort((a, b) => a.fullName.localeCompare(b.fullName));
  });
}

/** All offerings of one semester, by course code. A null semester means "not ready". */
export function useSemesterOfferings(semesterId: string | null | undefined) {
  return useAsync(semesterId ? `admin:offerings:${semesterId}` : null, async () => {
    const page = await listDocs<OfferingDoc>(
      COLLECTIONS.offerings,
      [where('semesterId', '==', semesterId), orderBy('courseCode')],
      { pageSize: LIST_LIMIT },
    );
    return page.items;
  });
}

/** Offerings in one status, newest first by the given timestamp field. */
export function useStatusOfferings(status: 'approved' | 'published', field: 'approvedAt' | 'publishedAt') {
  return useAsync(`admin:offerings:status:${status}`, async () => {
    const page = await listDocs<OfferingDoc>(
      COLLECTIONS.offerings,
      [where('status', '==', status), orderBy(field, 'desc')],
      { pageSize: LIST_LIMIT },
    );
    return page.items;
  });
}

/** Grade counts as rows, in the order of the grading scheme, then any other grade found. */
export function gradeRows(stats: ScoreStats | null | undefined, scheme?: GradingScheme | null) {
  if (!stats) return [];
  const order = (scheme?.bands ?? []).map((b) => b.grade);
  const grades = [...order, ...Object.keys(stats.gradeDistribution).filter((g) => !order.includes(g)).sort()];
  return grades.map((grade) => ({ grade, count: stats.gradeDistribution[grade] ?? 0 }));
}

/** The colour that stands for a batch status everywhere: the same tone as its badge. */
export const STATUS_COLOR: Record<BatchStatus, string> = {
  draft: 'var(--color-line-strong)',
  submitted: 'var(--color-warning)',
  under_review: 'var(--color-warning)',
  returned: 'var(--color-danger)',
  approved: 'var(--color-primary)',
  published: 'var(--color-success)',
};

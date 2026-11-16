/** Turns stored documents into plain report tables. No figure is computed here beyond merging stored statistics. */
import { mergeStats } from '@shared/analytics';
import { REMARK_CODE, type GradingScheme } from '@shared/grading';
import type { DepartmentDoc, OfferingDoc, ResultDoc } from '@shared/models';
import { BATCH_STATUS_LABEL } from '@shared/workflow';
import { formatDateTime } from '@/lib/format';
import { gradeRows, semesterLabel } from './data';

export type Cell = string | number | null;
export interface Report {
  title: string;
  subtitle: string;
  filename: string;
  headers: string[];
  rows: Cell[][];
  /** Shown under the table. */
  note?: string;
}

const published = (offerings: OfferingDoc[]) => offerings.filter((o) => o.status === 'published');

export function courseSheet(offering: OfferingDoc, results: ResultDoc[]): Report {
  const s = offering.stats;
  return {
    title: `Course result sheet: ${offering.courseCode} ${offering.courseTitle}`,
    subtitle: `${semesterLabel(offering)} · ${offering.units} units · ${offering.lecturerNames.join(', ')}`,
    filename: `result-sheet-${offering.id}.csv`,
    headers: ['Reg. number', 'Student', `CA (${offering.assessmentPolicy.caMax})`, `Exam (${offering.assessmentPolicy.examMax})`, 'Total', 'Grade'],
    rows: results.map((r) => [r.regNo, r.studentName, r.ca, r.exam, r.total, r.remark !== 'none' ? REMARK_CODE[r.remark] : r.grade]),
    note: s ? `Students ${s.count}. Scored ${s.scored}. Average ${s.average ?? '-'}. Pass rate ${s.passRate ?? '-'}%. Published ${formatDateTime(offering.publishedAt)}.` : undefined,
  };
}

export function departmentSummary(offerings: OfferingDoc[], departments: DepartmentDoc[], period: string): Report {
  const names = new Map(departments.map((d) => [d.id, d.name]));
  const groups = new Map<string, OfferingDoc[]>();
  for (const o of published(offerings)) groups.set(o.departmentId, [...(groups.get(o.departmentId) ?? []), o]);
  const rows = [...groups.entries()]
    .map(([id, list]): Cell[] => {
      const s = mergeStats(list.map((o) => o.stats));
      return [names.get(id) ?? id, list.length, s.count, s.scored, s.average, s.highest, s.lowest, s.passed, s.failed, s.passRate];
    })
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  return {
    title: 'Department performance summary',
    subtitle: period,
    filename: 'department-performance.csv',
    headers: ['Department', 'Courses', 'Results', 'Scored', 'Average', 'Highest', 'Lowest', 'Passed', 'Failed', 'Pass rate (%)'],
    rows,
    note: 'Published results only.',
  };
}

export function gradeDistribution(offerings: OfferingDoc[], scheme: GradingScheme | null | undefined, period: string): Report {
  const list = published(offerings);
  const total = mergeStats(list.map((o) => o.stats));
  const grades = gradeRows(total, scheme).map((g) => g.grade);
  const line = (label: string, title: string, stats: OfferingDoc['stats']): Cell[] => [
    label, title, stats?.scored ?? null, ...grades.map((g) => stats?.gradeDistribution[g] ?? 0), stats?.passRate ?? null,
  ];
  return {
    title: 'Grade distribution report',
    subtitle: period,
    filename: 'grade-distribution.csv',
    headers: ['Course', 'Title', 'Scored', ...grades, 'Pass rate (%)'],
    rows: list.length ? [...list.map((o) => line(o.courseCode, o.courseTitle, o.stats)), line('All courses', '', total)] : [],
    note: 'Published results only.',
  };
}

export function outstandingResults(offerings: OfferingDoc[], period: string): Report {
  return {
    title: 'Outstanding results report',
    subtitle: period,
    filename: 'outstanding-results.csv',
    headers: ['Course', 'Title', 'Lecturers', 'Students', 'Without a score', 'Status'],
    rows: offerings
      .filter((o) => o.status !== 'published')
      .map((o) => [o.courseCode, o.courseTitle, o.lecturerNames.join(', '), o.enrollmentCount, o.stats?.missing ?? null, BATCH_STATUS_LABEL[o.status]]),
    note: 'Offerings of the current semester whose results are not yet published.',
  };
}

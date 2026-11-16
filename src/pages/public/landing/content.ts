import type { BatchStatus } from '@shared/workflow';

export interface Item {
  title: string;
  body: string;
}

export const NAV = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#roles', label: 'Roles' },
];

export const FEATURES: Item[] = [
  { title: 'Student records', body: 'One record per student, keyed by registration number, with department, programme and level.' },
  { title: 'Result entry', body: 'Lecturers enter continuous assessment and examination marks for the courses assigned to them. Totals and grades are computed for them.' },
  { title: 'Review and approval', body: 'An examination officer checks each batch, then approves it or returns it with a comment.' },
  { title: 'Controlled publication', body: 'Students see a result only after an administrator publishes the approved batch.' },
  { title: 'Corrections with history', body: 'A published result changes only through a reviewed correction. The earlier version is kept.' },
  { title: 'Result sheets and reports', body: 'Each student gets a printable result sheet per semester. Staff get class lists and summaries for their own courses.' },
];

export const STEPS: (Item & { who: string; status: BatchStatus })[] = [
  { title: 'Enter', who: 'Lecturer', status: 'draft', body: 'The assigned lecturer records scores for the class and saves a draft.' },
  { title: 'Submit', who: 'Lecturer', status: 'submitted', body: 'Complete entries are locked and sent for review as one batch.' },
  { title: 'Review', who: 'Examination Officer', status: 'under_review', body: 'The officer opens the batch and checks it against the class list.' },
  { title: 'Approve', who: 'Examination Officer', status: 'approved', body: 'The batch is approved, or returned to the lecturer with the reason.' },
  { title: 'Publish', who: 'Administrator', status: 'published', body: 'Results and GPA appear on each student’s record.' },
];

export const ROLES = [
  { title: 'Administrator', works: 'Students, staff, academic structure, course offerings, settings', does: 'Sets the grading policy, publishes approved results and reads the audit log.' },
  { title: 'Lecturer', works: 'Assigned courses, submissions, corrections', does: 'Enters and submits results, and requests a correction when a published score is wrong.' },
  { title: 'Examination Officer', works: 'Review queue, corrections, reports', does: 'Approves or returns submitted batches and decides correction requests.' },
  { title: 'Student', works: 'Registered courses, results, performance, history', does: 'Reads published results, prints a result sheet and follows GPA across semesters.' },
];

export const PROCESSING: Item[] = [
  { title: 'Totals and grades', body: 'Computed on the server from the grading policy in force for that course.' },
  { title: 'GPA and CGPA', body: 'Worked out from published results on the scale the institution sets.' },
  { title: 'Pass rates and distributions', body: 'Per course, department and semester, for the staff who are allowed to see them.' },
];

export const SAFEGUARDS: Item[] = [
  { title: 'Access by role', body: 'Each account sees only what its role and assignments allow. The rules are enforced on the server and in the database.' },
  { title: 'One grading engine', body: 'Every total, grade and GPA comes from the same server calculation, never from a browser.' },
  { title: 'Audit trail', body: 'Each change records who made it, when, and what the values were before and after.' },
  { title: 'No silent zeros', body: 'A missing mark is never treated as zero. It is either outstanding or carries a code such as Absent.' },
  { title: 'Versioned results', body: 'A correction creates a new version. Earlier versions stay on file.' },
];

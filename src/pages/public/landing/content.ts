import { BadgeCheck, ChartColumn, ClipboardCheck, FilePenLine, GraduationCap, History, Landmark, Lock, PenLine, ScrollText, Send, ShieldCheck, UserCog, type LucideIcon } from 'lucide-react';

interface Item {
  icon: LucideIcon;
  title: string;
  body: string;
}

export const FEATURES: Item[] = [
  { icon: GraduationCap, title: 'Student records', body: 'One record per student, keyed by registration number, with department, programme and level.' },
  { icon: PenLine, title: 'Result entry', body: 'Lecturers enter continuous assessment and examination marks for the courses assigned to them. Totals and grades are computed for them.' },
  { icon: ClipboardCheck, title: 'Review and approval', body: 'An examination officer checks each batch and either approves it or returns it with a comment.' },
  { icon: Send, title: 'Controlled publication', body: 'Students see a result only after an administrator publishes the approved batch.' },
  { icon: FilePenLine, title: 'Corrections with history', body: 'A published result changes only through a reviewed correction. The earlier version is kept.' },
  { icon: ChartColumn, title: 'Performance analytics', body: 'Pass rates, grade distributions and GPA trends, drawn from published results.' },
];

export const STEPS = [
  { title: 'Enter', body: 'The assigned lecturer records scores for the class and saves a draft.' },
  { title: 'Submit', body: 'Complete entries are locked and sent for review as one batch.' },
  { title: 'Review', body: 'The examination officer opens the batch and checks it against the class list.' },
  { title: 'Approve', body: 'The batch is approved, or returned to the lecturer with the reason.' },
  { title: 'Publish', body: 'An administrator publishes. Results and GPA appear on each student’s record.' },
];

export const ROLES: Item[] = [
  { icon: UserCog, title: 'Administrator', body: 'Maintains students, staff, courses and sessions. Sets the grading policy and publishes approved results.' },
  { icon: PenLine, title: 'Lecturer', body: 'Enters and submits results for assigned courses, and requests corrections when a published score is wrong.' },
  { icon: BadgeCheck, title: 'Examination Officer', body: 'Reviews submitted batches, approves or returns them, and decides correction requests.' },
  { icon: GraduationCap, title: 'Student', body: 'Views registered courses, published results, a printable result sheet and GPA over time.' },
];

export const SAFEGUARDS: Item[] = [
  { icon: Lock, title: 'Access by role', body: 'Each account sees only what its role and assignments allow. The rules are enforced on the server and in the database.' },
  { icon: Landmark, title: 'One grading engine', body: 'Every total, grade and GPA is computed on the server from the policy in force for that course.' },
  { icon: ScrollText, title: 'Audit trail', body: 'Each change records who made it, when, and what the values were before and after.' },
  { icon: ShieldCheck, title: 'No silent zeros', body: 'A missing mark is never treated as zero. It is either outstanding or carries a code such as Absent.' },
  { icon: History, title: 'Versioned results', body: 'A correction creates a new version. Earlier versions stay on file.' },
];

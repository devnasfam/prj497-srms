/**
 * Firestore document shapes. This file is the single definition of the schema:
 * the server, the security rules, the seed and every page build against it.
 * All timestamps are epoch milliseconds (numbers), so a document is the same
 * plain object in the browser SDK, the Admin SDK and JSON.
 */
import type { AssessmentPolicy, GradingScheme, Remark } from './grading';
import type { ScoreStats } from './analytics';
import type { BatchStatus } from './workflow';

export const ROLES = ['admin', 'lecturer', 'exam_officer', 'student'] as const;
export type Role = (typeof ROLES)[number];
export const STAFF_ROLES = ['admin', 'lecturer', 'exam_officer'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrator',
  lecturer: 'Lecturer',
  exam_officer: 'Examination Officer',
  student: 'Student',
};

/** Roles a person may request when registering themselves. Administrator is never one of them. */
export const SIGNUP_ROLES = ['student', 'lecturer', 'exam_officer'] as const;
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export const ACCOUNT_STATUSES = ['active', 'suspended', 'deactivated'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const COLLECTIONS = {
  settings: 'settings',
  policyHistory: 'policyHistory',
  users: 'users',
  students: 'students',
  departments: 'departments',
  programmes: 'programmes',
  sessions: 'sessions',
  semesters: 'semesters',
  courses: 'courses',
  offerings: 'offerings',
  registrations: 'registrations',
  results: 'results',
  corrections: 'corrections',
  summaries: 'summaries',
  auditLogs: 'auditLogs',
  signups: 'signups',
} as const;

/** The one settings document: settings/institution. */
export const SETTINGS_DOC = 'institution';

export interface InstitutionSettings {
  name: string;
  abbreviation: string;
  /** True while the defaults are demonstration values, not the host's verified policy. */
  isDemo: boolean;
  /** 'tertiary' uses credit-unit GPA; 'school' reports percentages only. */
  structure: 'tertiary' | 'school';
  /** Optional https URL of the institution's logo. */
  logoUrl?: string | null;
  currentSessionId: string | null;
  currentSemesterId: string | null;
  assessmentPolicy: AssessmentPolicy;
  gradingScheme: GradingScheme;
  /** How a repeated course counts towards CGPA. */
  repeatPolicy: 'all_attempts' | 'best_attempt';
  updatedAt: number;
}

/** users/{uid}. The trusted authorization record. Never client-writable. */
export interface UserDoc {
  uid: string;
  fullName: string;
  email: string;
  role: Role;
  /** The master administrator. Only this account may grant, remove or suspend administrators. Exactly one exists. */
  owner?: boolean;
  status: AccountStatus;
  /** students/{id} for a student account. */
  studentId: string | null;
  /** Staff number for staff accounts. */
  staffNo: string | null;
  departmentId: string | null;
  phone: string | null;
  createdAt: number;
  updatedAt: number;
}

export const ENROLLMENT_STATUSES = ['active', 'suspended', 'graduated', 'withdrawn'] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

/** students/{id}. id is the normalized registration number, which makes it unique. */
export interface StudentDoc {
  id: string;
  regNo: string;
  fullName: string;
  /** Lowercased name, for prefix search. */
  nameLower: string;
  email: string;
  /** The student's Firebase account, created with the record (unusable until they set a password). */
  userUid: string;
  departmentId: string;
  programmeId: string;
  level: number;
  admissionSessionId: string | null;
  status: EnrollmentStatus;
  createdAt: number;
  updatedAt: number;
}

export interface DepartmentDoc {
  id: string;
  name: string;
  /** Unique; the document id is the lowercased code. */
  code: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProgrammeDoc {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  type: string;
  levels: number[];
  createdAt: number;
  updatedAt: number;
}

export const PERIOD_STATUSES = ['upcoming', 'active', 'completed'] as const;
export type PeriodStatus = (typeof PERIOD_STATUSES)[number];

/** sessions/{id}. id is the year pair, e.g. 2025-2026. */
export interface SessionDoc {
  id: string;
  /** e.g. 2025/2026 */
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  /** Start year, for ordering. */
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** semesters/{sessionId}_{number}. */
export interface SemesterDoc {
  id: string;
  sessionId: string;
  sessionName: string;
  number: 1 | 2 | 3;
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  /** session order * 10 + number: one sortable position across sessions. */
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** courses/{id}. The permanent definition. id is the normalized course code. */
export interface CourseDoc {
  id: string;
  code: string;
  title: string;
  departmentId: string;
  programmeId: string | null;
  level: number;
  units: number;
  classification: 'core' | 'elective';
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

/**
 * offerings/{courseId}_{semesterId}. A course taught in one semester, and the
 * result batch for it: one document carries the assignment, the policy
 * snapshot and the workflow state, so they cannot disagree.
 */
export interface OfferingDoc {
  id: string;
  courseId: string;
  /** Snapshots of the course at the time of offering; later edits to the course never change them. */
  courseCode: string;
  courseTitle: string;
  units: number;
  departmentId: string;
  level: number;
  sessionId: string;
  sessionName: string;
  semesterId: string;
  semesterName: string;
  semesterOrder: number;
  lecturerUids: string[];
  lecturerNames: string[];
  /** Policy snapshots: grades for this batch are always computed from these. */
  assessmentPolicy: AssessmentPolicy;
  gradingScheme: GradingScheme;
  enrollmentCount: number;
  status: BatchStatus;
  /** Incremented on every submission; 0 until first submitted. */
  version: number;
  /** Computed by the server at submission and after a correction. */
  stats: ScoreStats | null;
  submittedAt: number | null;
  submittedBy: string | null;
  submittedByName: string | null;
  reviewStartedAt: number | null;
  reviewedAt: number | null;
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewComment: string | null;
  approvedAt: number | null;
  publishedAt: number | null;
  publishedBy: string | null;
  publishedByName: string | null;
  createdAt: number;
  updatedAt: number;
}

/** registrations/{offeringId}_{studentId}. What the student may always see: no scores. */
export interface RegistrationDoc {
  id: string;
  offeringId: string;
  studentId: string;
  /** The student's account, so rules can match request.auth.uid without a lookup. */
  studentUid: string;
  courseCode: string;
  courseTitle: string;
  units: number;
  sessionId: string;
  sessionName: string;
  semesterId: string;
  semesterName: string;
  semesterOrder: number;
  status: 'registered' | 'withdrawn';
  createdAt: number;
}

/** results/{offeringId}_{studentId}. One per registration, created with it. */
export interface ResultDoc {
  id: string;
  offeringId: string;
  studentId: string;
  studentUid: string;
  studentName: string;
  regNo: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  units: number;
  departmentId: string;
  sessionId: string;
  sessionName: string;
  semesterId: string;
  semesterName: string;
  semesterOrder: number;
  /** Copied from the offering so rules can scope a lecturer without a lookup. */
  lecturerUids: string[];
  ca: number | null;
  exam: number | null;
  remark: Remark;
  /** Server-computed. Never accepted from a client. */
  total: number | null;
  grade: string | null;
  point: number | null;
  passed: boolean | null;
  /** Mirrors the offering's batch status. */
  status: BatchStatus;
  /** The only flag that makes a result student-visible. */
  published: boolean;
  /** Revision number; previous revisions live in results/{id}/revisions/{version}. */
  version: number;
  policyVersion: number;
  schemeVersion: number;
  enteredBy: string | null;
  publishedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

/** results/{id}/revisions/{version}. An immutable copy of a published result before a correction. */
export interface ResultRevisionDoc {
  version: number;
  ca: number | null;
  exam: number | null;
  remark: Remark;
  total: number | null;
  grade: string | null;
  point: number | null;
  correctionId: string;
  replacedAt: number;
  replacedBy: string;
}

export const CORRECTION_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type CorrectionStatus = (typeof CORRECTION_STATUSES)[number];

export interface ScoreSnapshot {
  ca: number | null;
  exam: number | null;
  remark: Remark;
  total: number | null;
  grade: string | null;
}

/** corrections/{id}. A request to change one published result. */
export interface CorrectionDoc {
  id: string;
  resultId: string;
  offeringId: string;
  studentId: string;
  studentName: string;
  regNo: string;
  courseCode: string;
  courseTitle: string;
  lecturerUids: string[];
  original: ScoreSnapshot;
  proposed: ScoreSnapshot;
  reason: string;
  requestedBy: string;
  requestedByName: string;
  requestedAt: number;
  status: CorrectionStatus;
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewComment: string | null;
  reviewedAt: number | null;
}

/**
 * summaries/{studentId}_{semesterId}. Derived from published results only and
 * rebuilt by the server whenever a batch is published or a result corrected.
 */
export interface SummaryDoc {
  id: string;
  studentId: string;
  studentUid: string;
  sessionId: string;
  sessionName: string;
  semesterId: string;
  semesterName: string;
  semesterOrder: number;
  courses: number;
  unitsAttempted: number;
  unitsPassed: number;
  qualityPoints: number;
  /** null when GPA is disabled by policy or no units count. */
  gpa: number | null;
  averageScore: number | null;
  cumulativeUnits: number;
  cumulativeUnitsPassed: number;
  cumulativeQualityPoints: number;
  cgpa: number | null;
  updatedAt: number;
}

export const AUDIT_SCOPES = ['accounts', 'academic', 'results', 'settings'] as const;
export type AuditScope = (typeof AUDIT_SCOPES)[number];

/** auditLogs/{id}. Written only by the server. */
export interface AuditLogDoc {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: Role;
  /** The server action name, e.g. results.approve. */
  action: string;
  scope: AuditScope;
  targetType: string;
  targetId: string;
  summary: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  requestId: string;
  at: number;
}

/** Deterministic ids. Using them is what makes duplicates impossible. */
export const ids = {
  normalize: (value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, ''),
  student: (regNo: string) => ids.normalize(regNo),
  course: (code: string) => ids.normalize(code),
  department: (code: string) => ids.normalize(code),
  programme: (code: string) => ids.normalize(code),
  session: (name: string) => ids.normalize(name),
  semester: (sessionId: string, number: number) => `${sessionId}_${number}`,
  offering: (courseId: string, semesterId: string) => `${courseId}_${semesterId}`,
  result: (offeringId: string, studentId: string) => `${offeringId}_${studentId}`,
  summary: (studentId: string, semesterId: string) => `${studentId}_${semesterId}`,
};

/** A class larger than this cannot move through the workflow in one atomic transaction. */
export const MAX_CLASS_SIZE = 400;

export const SIGNUP_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type SignupStatus = (typeof SIGNUP_STATUSES)[number];

/**
 * signups/{uid}. A self-registered student awaiting an administrator's decision.
 * The account has a verified email and NO users document until it is approved,
 * so it can read nothing but this document.
 */
export interface SignupDoc {
  uid: string;
  fullName: string;
  /** The verified email from the ID token, never from the form. */
  email: string;
  /** What the applicant asked for. Missing on older documents: treat as 'student'. */
  requestedRole?: SignupRole;
  /** Students only; empty string for staff requests. */
  regNo: string;
  /** Staff requests only. */
  staffNo?: string | null;
  status: SignupStatus;
  /** Set by the server for the administrator only: a student record or another pending signup already uses this registration number. */
  regNoInUse: boolean;
  decidedBy: string | null;
  decidedByName: string | null;
  /** Shown to the applicant when rejected. */
  decisionComment: string | null;
  decidedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

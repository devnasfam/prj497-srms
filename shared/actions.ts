/**
 * The server action contract. Every write in the system is one of these
 * actions, sent as POST /api { action, input } with a Firebase ID token.
 * The server validates `input` with the schema here and checks `permission`
 * against the caller's CURRENT users/{uid} record before running anything.
 * The browser never writes to Firestore directly.
 */
import { z } from 'zod';
import { REMARKS } from './grading';
import { ACCOUNT_STATUSES, ENROLLMENT_STATUSES, PERIOD_STATUSES, STAFF_ROLES, SIGNUP_ROLES, MAX_CLASS_SIZE } from './models';
import type { Permission } from './permissions';

const text = (max = 120) => z.string().trim().min(1).max(max);
const id = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9_-]+$/, 'Invalid identifier.');
const email = z.string().trim().toLowerCase().email().max(200);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.');
const level = z.number().int().min(1).max(900);
const mark = z.number().int().min(0).max(100).nullable();
const comment = z.string().trim().max(1000);

const assessmentPolicy = z.strictObject({ caMax: z.number().int().min(0).max(100), examMax: z.number().int().min(0).max(100) });
const gradeBand = z.strictObject({ min: z.number().int(), max: z.number().int(), grade: text(4), point: z.number().min(0).max(10) });

const studentFields = {
  regNo: text(40),
  fullName: text(),
  email,
  departmentId: id,
  programmeId: id,
  level,
  admissionSessionId: id.nullable(),
};

const scoreRow = z.strictObject({ studentId: id, ca: mark, exam: mark, remark: z.enum(REMARKS) });

export const ACTIONS = {
  // Accounts
  'users.create': {
    permission: 'users.manage',
    input: z.strictObject({ fullName: text(), email, role: z.enum(STAFF_ROLES), staffNo: text(40), departmentId: id.nullable() }),
  },
  'users.setStatus': { permission: 'users.manage', input: z.strictObject({ uid: id, status: z.enum(ACCOUNT_STATUSES), reason: comment }) },
  /** Owner only. Makes another active administrator the master administrator; the caller stays an administrator. */
  'users.transferOwnership': { permission: 'users.manage', input: z.strictObject({ uid: id, reason: comment.min(5) }) },
  'users.setRole': { permission: 'users.manage', input: z.strictObject({ uid: id, role: z.enum(STAFF_ROLES), reason: comment }) },
  /** Returns a one-time link the account owner (staff or student) uses to set a password. */
  'users.setupLink': { permission: 'users.manage', input: z.strictObject({ uid: id }) },

  // Students
  'students.create': { permission: 'students.manage', input: z.strictObject(studentFields) },
  'students.update': {
    permission: 'students.manage',
    input: z.strictObject({ id, fullName: text(), departmentId: id, programmeId: id, level, status: z.enum(ENROLLMENT_STATUSES) }),
  },
  /** Rows that fail are reported individually; existing records are never overwritten. */
  'students.import': { permission: 'students.manage', input: z.strictObject({ rows: z.array(z.strictObject(studentFields)).min(1).max(200) }) },

  // Student self-registration
  /**
   * permission null: callable by a signed-in account with a VERIFIED email and no users document.
   * Creates or replaces the caller's own pending signup. The response never says whether the
   * registration number matches a record.
   */
  'signup.submit': {
    permission: null,
    input: z
      .strictObject({ fullName: text(), role: z.enum(SIGNUP_ROLES).default('student'), regNo: text(40).nullable().optional(), staffNo: text(40).nullable().optional() })
      .refine((v) => (v.role === 'student' ? Boolean(v.regNo) : Boolean(v.staffNo)), { message: 'Give your registration number (students) or staff number (staff).' }),
  },
  /** Approve creates the student record and the users document for that uid. Refused if the registration number already has a record. */
  'signups.decide': {
    permission: 'signups.decide',
    /** `role` lets the administrator grant a different role than the one requested; it can never be admin. Staff approval needs no programme or level. */
    input: z.strictObject({ uid: id, approve: z.boolean(), role: z.enum(SIGNUP_ROLES).nullable().optional(), departmentId: id.nullable(), programmeId: id.nullable(), level: level.nullable(), comment }),
  },

  // Academic structure
  'departments.save': { permission: 'academic.manage', input: z.strictObject({ id: id.nullable(), name: text(), code: text(12) }) },
  'programmes.save': {
    permission: 'academic.manage',
    input: z.strictObject({ id: id.nullable(), name: text(), code: text(12), departmentId: id, type: text(60), levels: z.array(level).min(1).max(10) }),
  },
  'sessions.save': {
    permission: 'academic.manage',
    input: z.strictObject({ id: id.nullable(), name: z.string().regex(/^\d{4}\/\d{4}$/, 'Use the form 2025/2026.'), startDate: isoDate, endDate: isoDate, status: z.enum(PERIOD_STATUSES) }),
  },
  'semesters.save': {
    permission: 'academic.manage',
    input: z.strictObject({ sessionId: id, number: z.union([z.literal(1), z.literal(2), z.literal(3)]), startDate: isoDate, endDate: isoDate, status: z.enum(PERIOD_STATUSES) }),
  },
  /** Makes one semester (and its session) the current academic period. */
  'semesters.setCurrent': { permission: 'academic.manage', input: z.strictObject({ semesterId: id }) },
  'courses.save': {
    permission: 'academic.manage',
    input: z.strictObject({
      id: id.nullable(), code: text(12), title: text(), departmentId: id, programmeId: id.nullable(), level,
      units: z.number().int().min(0).max(12), classification: z.enum(['core', 'elective']), active: z.boolean(),
    }),
  },

  // Offerings and registrations
  'offerings.create': {
    permission: 'offerings.manage',
    input: z.strictObject({ courseId: id, semesterId: id, lecturerUids: z.array(id).min(1).max(5), assessmentPolicy: assessmentPolicy.nullable() }),
  },
  'offerings.assignLecturers': { permission: 'offerings.manage', input: z.strictObject({ offeringId: id, lecturerUids: z.array(id).min(1).max(5) }) },
  'registrations.add': { permission: 'registrations.manage', input: z.strictObject({ offeringId: id, studentIds: z.array(id).min(1).max(MAX_CLASS_SIZE) }) },
  'registrations.remove': { permission: 'registrations.manage', input: z.strictObject({ offeringId: id, studentId: id }) },

  // Settings
  'settings.update': {
    permission: 'settings.manage',
    input: z.strictObject({
      name: text(), abbreviation: text(20), logoUrl: z.string().trim().url().startsWith('https://').max(500).nullable().optional(), isDemo: z.boolean(), structure: z.enum(['tertiary', 'school']),
      repeatPolicy: z.enum(['all_attempts', 'best_attempt']),
      assessmentPolicy,
      gradingScheme: z.strictObject({ name: text(), passMark: z.number().int().min(0).max(100), gpaEnabled: z.boolean(), bands: z.array(gradeBand).min(1).max(12) }),
    }),
  },

  // Result workflow
  'results.saveDraft': { permission: 'results.enter', input: z.strictObject({ offeringId: id, rows: z.array(scoreRow).min(1).max(MAX_CLASS_SIZE) }) },
  'results.submit': { permission: 'results.submit', input: z.strictObject({ offeringId: id }) },
  'results.startReview': { permission: 'results.review', input: z.strictObject({ offeringId: id }) },
  'results.approve': { permission: 'results.review', input: z.strictObject({ offeringId: id, comment }) },
  'results.return': { permission: 'results.review', input: z.strictObject({ offeringId: id, comment: comment.min(5, 'Explain what the lecturer must correct.') }) },
  /** Idempotent: publishing an already published batch only rebuilds its summaries. */
  'results.publish': { permission: 'results.publish', input: z.strictObject({ offeringId: id }) },

  // Corrections to published results
  'corrections.request': {
    permission: 'corrections.request',
    input: z.strictObject({ resultId: id, ca: mark, exam: mark, remark: z.enum(REMARKS), reason: comment.min(10, 'Give the reason for the correction.') }),
  },
  'corrections.decide': { permission: 'corrections.decide', input: z.strictObject({ correctionId: id, approve: z.boolean(), comment }) },

  // Own profile
  'profile.update': { permission: 'profile.update', input: z.strictObject({ phone: z.string().trim().max(20).regex(/^[+0-9 ()-]*$/, 'Use digits only.') }) },
} as const satisfies Record<string, { permission: Permission | null; input: z.ZodType }>;

export type ActionName = keyof typeof ACTIONS;
export type ActionInput<N extends ActionName> = z.input<(typeof ACTIONS)[N]['input']>;

/** What each action returns in `data`. Actions not listed return `{}`. */
export interface ActionOutputs {
  'users.create': { uid: string; setupLink: string };
  'users.setupLink': { setupLink: string };
  'students.create': { id: string; uid: string };
  'signups.decide': { studentId: string | null };
  'students.import': { created: number; failed: { row: number; regNo: string; error: string }[] };
  'departments.save': { id: string };
  'programmes.save': { id: string };
  'sessions.save': { id: string };
  'semesters.save': { id: string };
  'courses.save': { id: string };
  'offerings.create': { id: string };
  'registrations.add': { added: number; skipped: number };
  'results.saveDraft': { saved: number };
  'corrections.request': { id: string };
}
export type ActionOutput<N extends ActionName> = N extends keyof ActionOutputs ? ActionOutputs[N] : Record<string, never>;

/** The wire format of POST /api. */
export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: { code: ApiErrorCode; message: string; details?: string[] } };

export const API_ERROR_CODES = [
  'unauthenticated', // 401: missing, invalid or expired token
  'account_inactive', // 403: suspended or deactivated
  'forbidden', // 403: role or scope does not allow it
  'invalid_input', // 400
  'not_found', // 404
  'conflict', // 409: duplicate, or the record is not in a state that allows this
  'internal', // 500
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

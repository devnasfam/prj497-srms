import { describe, expect, it } from 'vitest';
import { ACTIONS } from '@shared/actions';
import { PASSWORD_MIN, registrationSchema, signUpSchema, signupInput } from '../../src/pages/auth/schemas';
import { ROLES, ids, type Role } from '@shared/models';
import { PERMISSIONS, can, type Permission } from '@shared/permissions';
import {
  BATCH_ACTIONS,
  BATCH_STATUSES,
  TRANSITIONS,
  canChangeRegistrations,
  canEditScores,
  checkTransition,
  type BatchAction,
  type BatchStatus,
} from '@shared/workflow';

describe('result workflow', () => {
  // Written out by hand from the architecture document, not derived from TRANSITIONS.
  const ALLOWED: [BatchStatus, BatchAction, Role, BatchStatus][] = [
    ['draft', 'submit', 'lecturer', 'submitted'],
    ['returned', 'submit', 'lecturer', 'submitted'],
    ['submitted', 'start_review', 'exam_officer', 'under_review'],
    ['under_review', 'approve', 'exam_officer', 'approved'],
    ['under_review', 'return', 'exam_officer', 'returned'],
    ['approved', 'publish', 'admin', 'published'],
  ];
  const key = (status: string, action: string, role: string) => `${status}|${action}|${role}`;
  const allowed = new Map(ALLOWED.map(([status, action, role, to]) => [key(status, action, role), to]));

  const matrix = BATCH_STATUSES.flatMap((status) => BATCH_ACTIONS.flatMap((action) => ROLES.map((role) => [status, action, role] as const)));

  it('covers all 120 combinations', () => {
    expect(matrix).toHaveLength(120);
  });

  it.each(matrix)('%s + %s by %s', (status, action, role) => {
    const check = checkTransition(status, action, role);
    const to = allowed.get(key(status, action, role));
    if (to) expect(check).toEqual({ ok: true, to });
    else expect(check).toMatchObject({ ok: false, reason: expect.any(String) });
  });

  it('the TRANSITIONS table has exactly the allowed rows', () => {
    const rows = BATCH_ACTIONS.flatMap((action) => TRANSITIONS[action].from.map((from) => key(from, action, TRANSITIONS[action].role)));
    expect(rows.sort()).toEqual([...allowed.keys()].sort());
  });

  it('scores are editable only in draft and returned; registrations only in draft', () => {
    expect(BATCH_STATUSES.filter(canEditScores)).toEqual(['draft', 'returned']);
    expect(BATCH_STATUSES.filter(canChangeRegistrations)).toEqual(['draft']);
  });
});

describe('permissions', () => {
  it('a student has only profile.update', () => {
    const permissions = Object.keys(PERMISSIONS) as Permission[];
    expect(permissions.filter((p) => can('student', p))).toEqual(['profile.update']);
  });

  it('review and publication are separated', () => {
    expect(ROLES.filter((r) => can(r, 'results.enter'))).toEqual(['lecturer']);
    expect(ROLES.filter((r) => can(r, 'results.review'))).toEqual(['exam_officer']);
    expect(ROLES.filter((r) => can(r, 'results.publish'))).toEqual(['admin']);
    expect(ROLES.filter((r) => can(r, 'users.manage'))).toEqual(['admin']);
  });
});

describe('action schemas', () => {
  const draft = ACTIONS['results.saveDraft'].input;
  const scoreRow = { studentId: 'u-2021-001', ca: 20, exam: 50, remark: 'none' };
  const student = {
    regNo: 'U/2021/001',
    fullName: 'Ada Obi',
    email: 'ada@example.com',
    departmentId: 'csc',
    programmeId: 'bsc-csc',
    level: 100,
    admissionSessionId: null,
  };
  const staff = { fullName: 'Dr Bello', email: 'bello@example.com', staffNo: 'S/01', departmentId: null };

  it('accepts a valid draft and refuses a smuggled total or grade', () => {
    expect(draft.safeParse({ offeringId: 'csc-101_2025-2026_1', rows: [scoreRow] }).success).toBe(true);
    expect(draft.safeParse({ offeringId: 'csc-101_2025-2026_1', rows: [{ ...scoreRow, total: 100 }] }).success).toBe(false);
    expect(draft.safeParse({ offeringId: 'csc-101_2025-2026_1', rows: [{ ...scoreRow, grade: 'A' }] }).success).toBe(false);
  });

  it.each([12.5, -1, 101, '20'])('refuses a mark of %o', (ca) => {
    expect(draft.safeParse({ offeringId: 'o1', rows: [{ ...scoreRow, ca }] }).success).toBe(false);
  });

  it('students.create refuses a role', () => {
    expect(ACTIONS['students.create'].input.safeParse(student).success).toBe(true);
    expect(ACTIONS['students.create'].input.safeParse({ ...student, role: 'admin' }).success).toBe(false);
  });

  it('users.create refuses the student role and unknown roles', () => {
    const schema = ACTIONS['users.create'].input;
    expect(schema.safeParse({ ...staff, role: 'lecturer' }).success).toBe(true);
    expect(schema.safeParse({ ...staff, role: 'student' }).success).toBe(false);
    expect(schema.safeParse({ ...staff, role: 'superadmin' }).success).toBe(false);
  });

  it('returning a batch needs a comment, a correction needs a reason', () => {
    const returned = ACTIONS['results.return'].input;
    expect(returned.safeParse({ offeringId: 'o1' }).success).toBe(false);
    expect(returned.safeParse({ offeringId: 'o1', comment: '      ' }).success).toBe(false);
    expect(returned.safeParse({ offeringId: 'o1', comment: 'Recheck the CA for row 3.' }).success).toBe(true);
    const correction = ACTIONS['corrections.request'].input;
    const base = { resultId: 'r1', ca: 25, exam: 50, remark: 'none' };
    expect(correction.safeParse(base).success).toBe(false);
    expect(correction.safeParse({ ...base, reason: 'typo' }).success).toBe(false);
    expect(correction.safeParse({ ...base, reason: 'The exam script was re-marked.' }).success).toBe(true);
  });

  it('lowercases and trims an email', () => {
    const parsed = ACTIONS['users.create'].input.parse({ ...staff, role: 'lecturer', email: '  Bello@Example.COM ' });
    expect(parsed.email).toBe('bello@example.com');
  });

  it.each(['a/b', '../users', 'a.b', 'a b', ''])('refuses the identifier %o', (offeringId) => {
    expect(ACTIONS['results.submit'].input.safeParse({ offeringId }).success).toBe(false);
  });
});

describe('ids', () => {
  it('normalizes to one deterministic id', () => {
    expect(ids.course('CSC 101')).toBe('csc-101');
    expect(ids.course('csc-101')).toBe('csc-101');
    expect(ids.course('  CSC/101 ')).toBe('csc-101');
    expect(ids.student('U/2021/CSC/001')).toBe('u-2021-csc-001');
    expect(ids.result(ids.offering('csc-101', ids.semester('2025-2026', 1)), 'u-2021-csc-001')).toBe('csc-101_2025-2026_1_u-2021-csc-001');
  });
});

describe('student self-registration contract', () => {
  const submit = ACTIONS['signup.submit'].input;
  const decide = ACTIONS['signups.decide'].input;
  const approval = { uid: 'uid_1', approve: true, departmentId: 'csc', programmeId: 'bsc-csc', level: 100, comment: '' };

  it('signup.submit is the only action without a permission, and only an administrator decides', () => {
    const open = Object.entries(ACTIONS).filter(([, action]) => action.permission === null).map(([name]) => name);
    expect(open).toEqual(['signup.submit']);
    expect(ACTIONS['signups.decide'].permission).toBe('signups.decide');
    expect(ROLES.filter((role) => can(role, 'signups.decide'))).toEqual(['admin']);
  });

  it('signup.submit takes a name, a role (student by default) and the number for that role, trimmed, and nothing else', () => {
    expect(submit.parse({ fullName: '  Ada Obi ', regNo: ' DA/100 ' })).toEqual({ fullName: 'Ada Obi', role: 'student', regNo: 'DA/100' });
    for (const extra of [{ email: 'a@b.co' }, { role: 'admin' }, { status: 'approved' }, { uid: 'someone' }, { regNoInUse: false }, { owner: true }]) {
      expect(submit.safeParse({ fullName: 'Ada Obi', regNo: 'DA/100', ...extra }).success).toBe(false);
    }
    expect(submit.safeParse({ fullName: '   ', regNo: 'DA/100' }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi', regNo: '' }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi', regNo: 'x'.repeat(41) }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi' }).success).toBe(false);
  });

  it('signup.submit needs a registration number from a student and a staff number from staff', () => {
    expect(submit.parse({ fullName: 'Ada Obi', role: 'lecturer', staffNo: ' ST/9 ' })).toEqual({ fullName: 'Ada Obi', role: 'lecturer', staffNo: 'ST/9' });
    expect(submit.safeParse({ fullName: 'Ada Obi', role: 'exam_officer', staffNo: 'ST/9', regNo: null }).success).toBe(true);
    // The wrong number for the role does not count.
    expect(submit.safeParse({ fullName: 'Ada Obi', role: 'lecturer', regNo: 'DA/100' }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi', role: 'exam_officer' }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi', role: 'lecturer', staffNo: '' }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi', role: 'lecturer', staffNo: null }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi', role: 'lecturer', staffNo: 'x'.repeat(41) }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi', role: 'student', staffNo: 'ST/9' }).success).toBe(false);
    expect(submit.safeParse({ fullName: 'Ada Obi', role: 'student', regNo: null, staffNo: 'ST/9' }).success).toBe(false);
  });

  it('signups.decide may grant a different self-registration role, never administrator; ownership transfer needs a reason', () => {
    expect(decide.safeParse({ ...approval, role: 'lecturer', programmeId: null, level: null, departmentId: null }).success).toBe(true);
    expect(decide.safeParse({ ...approval, role: null }).success).toBe(true);
    expect(decide.safeParse({ ...approval, role: 'admin' }).success).toBe(false);
    const transfer = ACTIONS['users.transferOwnership'];
    expect(transfer.permission).toBe('users.manage');
    expect(transfer.input.safeParse({ uid: 'uid_2', reason: 'Handing over.' }).success).toBe(true);
    expect(transfer.input.safeParse({ uid: 'uid_2', reason: 'no' }).success).toBe(false);
    expect(transfer.input.safeParse({ uid: 'uid_2', reason: 'Handing over.', owner: true }).success).toBe(false);
  });

  it('signups.decide accepts an approval with a placement and a rejection without one', () => {
    expect(decide.safeParse(approval).success).toBe(true);
    expect(decide.safeParse({ uid: 'uid_1', approve: false, departmentId: null, programmeId: null, level: null, comment: 'Wrong number.' }).success).toBe(true);
    expect(decide.safeParse({ ...approval, level: 0 }).success).toBe(false);
    expect(decide.safeParse({ ...approval, level: 100.5 }).success).toBe(false);
    expect(decide.safeParse({ ...approval, uid: 'a/b' }).success).toBe(false);
    expect(decide.safeParse({ ...approval, approve: 'yes' }).success).toBe(false);
    expect(decide.safeParse({ ...approval, role: 'admin' }).success).toBe(false);
    expect(decide.safeParse({ ...approval, comment: 'x'.repeat(1001) }).success).toBe(false);
  });

  it('settings.update takes an https logo, none, or null', () => {
    const logo = ACTIONS['settings.update'].input.shape.logoUrl;
    expect(logo.safeParse('https://example.edu/logo.png').success).toBe(true);
    expect(logo.safeParse(null).success).toBe(true);
    expect(logo.safeParse(undefined).success).toBe(true);
    expect(logo.safeParse('http://example.edu/logo.png').success).toBe(false);
    expect(logo.safeParse('javascript:alert(1)').success).toBe(false);
  });
});

describe('sign-up form', () => {
  const form = { fullName: 'Ada Obi', email: 'ada@example.edu', regNo: 'DA/100', password: 'long-enough-pw', confirmPassword: 'long-enough-pw' };
  const errorPaths = (value: unknown) => {
    const result = signUpSchema.safeParse(value);
    return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
  };

  it('accepts a complete form and trims what the server will trim', () => {
    expect(signUpSchema.parse({ ...form, fullName: ' Ada Obi ', regNo: ' DA/100 ' })).toMatchObject({ fullName: 'Ada Obi', regNo: 'DA/100' });
  });

  it('needs a password of at least ten characters, typed twice the same', () => {
    expect(PASSWORD_MIN).toBe(10);
    expect(errorPaths({ ...form, password: '123456789', confirmPassword: '123456789' })).toEqual(['password']);
    expect(errorPaths({ ...form, password: '1234567890', confirmPassword: '1234567890' })).toEqual([]);
    expect(errorPaths({ ...form, confirmPassword: 'long-enough-pW' })).toEqual(['confirmPassword']);
  });

  it('refuses a bad email, an empty name and a registration number with no letters or digits', () => {
    expect(errorPaths({ ...form, email: 'ada@' })).toEqual(['email']);
    expect(errorPaths({ ...form, fullName: '  ' })).toEqual(['fullName']);
    expect(errorPaths({ ...form, regNo: '//--' })).toEqual(['regNo']);
    expect(errorPaths({ ...form, regNo: 'x'.repeat(41) })).toEqual(['regNo']);
  });

  it('offers the self-registration roles only, and asks staff for a staff number instead', () => {
    expect(signUpSchema.parse(form)).toMatchObject({ role: 'student' });
    expect(errorPaths({ ...form, role: 'admin' })).toEqual(['role']);
    expect(errorPaths({ ...form, role: 'lecturer' })).toEqual(['staffNo']); // the registration number does not stand in
    expect(errorPaths({ ...form, role: 'exam_officer', regNo: '', staffNo: ' ST/9 ' })).toEqual([]);
    expect(errorPaths({ ...form, regNo: '' })).toEqual(['regNo']);
    expect(Object.keys(registrationSchema.parse({ fullName: 'Ada Obi', regNo: 'DA/100', status: 'approved', owner: true })).sort()).toEqual(['fullName', 'regNo', 'role', 'staffNo']);
  });

  it('what the onboarding form accepts, the server accepts', () => {
    const submit = ACTIONS['signup.submit'].input;
    const student = signupInput(registrationSchema.parse({ fullName: ' Ada Obi ', regNo: ' DA/100 ', staffNo: 'left over' }));
    expect(submit.parse(student)).toEqual({ fullName: 'Ada Obi', role: 'student', regNo: 'DA/100' });
    const staff = signupInput(registrationSchema.parse({ fullName: 'Ada Obi', role: 'lecturer', regNo: 'left over', staffNo: ' ST/9 ' }));
    expect(submit.parse(staff)).toEqual({ fullName: 'Ada Obi', role: 'lecturer', staffNo: 'ST/9' });
  });
});

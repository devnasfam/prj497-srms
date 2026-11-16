import { describe, expect, it } from 'vitest';
import { ACTIONS } from '@shared/actions';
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

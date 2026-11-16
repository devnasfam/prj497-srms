/**
 * The permission matrix. One table, read by the server before every action
 * and by the UI to decide what to show. Showing a control is never the
 * authorization: the server and the Firestore rules decide.
 */
import type { Role } from './models';

export const PERMISSIONS = {
  'users.manage': ['admin'],
  'students.manage': ['admin'],
  'signups.decide': ['admin'],
  'academic.manage': ['admin'],
  'offerings.manage': ['admin'],
  'registrations.manage': ['admin'],
  'settings.manage': ['admin'],
  /** Scope is narrowed further to the lecturer's own offerings by the server. */
  'results.enter': ['lecturer'],
  'results.submit': ['lecturer'],
  'results.review': ['exam_officer'],
  'results.publish': ['admin'],
  'corrections.request': ['lecturer'],
  'corrections.decide': ['exam_officer'],
  'analytics.institution': ['admin', 'exam_officer'],
  'audit.viewAll': ['admin'],
  'profile.update': ['admin', 'lecturer', 'exam_officer', 'student'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

/** Where each role lands after sign-in. */
export const HOME_PATH: Record<Role, string> = {
  admin: '/admin',
  lecturer: '/lecturer',
  exam_officer: '/officer',
  student: '/student',
};

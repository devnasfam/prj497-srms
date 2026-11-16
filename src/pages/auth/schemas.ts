/** Form schemas for self-registration. Pure, so the unit tests import them directly. */
import { z } from 'zod';
import { SIGNUP_ROLES, type SignupRole } from '@shared/models';

export const PASSWORD_MIN = 10;

const fullName = z.string().trim().min(1, 'Enter your full name.').max(120, 'Use at most 120 characters.');
const number = z.string().trim().max(40, 'Use at most 40 characters.');

/** Students give a registration number, staff a staff number; the other field is ignored. */
const identity = { fullName, role: z.enum(SIGNUP_ROLES).default('student'), regNo: number.default(''), staffNo: number.default('') };
function checkNumber(values: { role: SignupRole; regNo: string; staffNo: string }, ctx: z.RefinementCtx): void {
  if (values.role !== 'student') {
    if (!values.staffNo) ctx.addIssue({ code: 'custom', path: ['staffNo'], message: 'Enter your staff number.' });
  } else if (!values.regNo) {
    ctx.addIssue({ code: 'custom', path: ['regNo'], message: 'Enter your registration number.' });
  } else if (!/[A-Za-z0-9]/.test(values.regNo)) {
    ctx.addIssue({ code: 'custom', path: ['regNo'], message: 'Enter a registration number with letters or digits.' });
  }
}

export const SIGNUP_ROLE_LABEL: Record<SignupRole, string> = { student: 'Student', lecturer: 'Lecturer', exam_officer: 'Examination officer' };

/** The onboarding form. `signupInput` turns its values into what the server's signup.submit takes. */
export const registrationSchema = z.object(identity).superRefine(checkNumber);
export type RegistrationFields = z.input<typeof registrationSchema>;
export type RegistrationValues = z.output<typeof registrationSchema>;

export function signupInput(values: Pick<RegistrationValues, 'fullName' | 'role' | 'regNo' | 'staffNo'>) {
  const { fullName, role } = values;
  return role === 'student' ? { fullName, role, regNo: values.regNo } : { fullName, role, staffNo: values.staffNo };
}

export const signUpSchema = z
  .object({
    fullName,
    email: z.string().trim().min(1, 'Enter your email address.').email('Enter a valid email address.'),
    role: identity.role,
    regNo: identity.regNo,
    staffNo: identity.staffNo,
    password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`).max(200, 'Use at most 200 characters.'),
    confirmPassword: z.string().min(1, 'Enter the password again.'),
  })
  .superRefine(checkNumber)
  .refine((values) => values.password === values.confirmPassword, { path: ['confirmPassword'], message: 'The two passwords do not match.' });
export type SignUpFields = z.input<typeof signUpSchema>;
export type SignUpValues = z.output<typeof signUpSchema>;

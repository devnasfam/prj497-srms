/** Form schemas for self-registration. Pure, so the unit tests import them directly. */
import { z } from 'zod';

export const PASSWORD_MIN = 10;

const fullName = z.string().trim().min(1, 'Enter your full name.').max(120, 'Use at most 120 characters.');
const regNo = z.string().trim().min(1, 'Enter your registration number.').max(40, 'Use at most 40 characters.')
  .regex(/[A-Za-z0-9]/, 'Enter a registration number with letters or digits.');

/** What the server's signup.submit takes. */
export const registrationSchema = z.object({ fullName, regNo });
export type RegistrationValues = z.infer<typeof registrationSchema>;

export const signUpSchema = z
  .object({
    fullName,
    email: z.string().trim().min(1, 'Enter your email address.').email('Enter a valid email address.'),
    regNo,
    password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`).max(200, 'Use at most 200 characters.'),
    confirmPassword: z.string().min(1, 'Enter the password again.'),
  })
  .refine((values) => values.password === values.confirmPassword, { path: ['confirmPassword'], message: 'The two passwords do not match.' });
export type SignUpValues = z.infer<typeof signUpSchema>;

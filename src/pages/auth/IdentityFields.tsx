import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { SIGNUP_ROLES, type SignupRole } from '@shared/models';
import { Field, Input } from '@/ui';
import { SIGNUP_ROLE_LABEL, type RegistrationFields } from './schemas';

/**
 * "I am registering as" and the number that goes with it. Shared by /sign-up and /onboarding,
 * whose forms both carry role, regNo and staffNo.
 */
export function IdentityFields({ role, register, errors }: {
  role: SignupRole;
  // Both forms extend RegistrationFields; the wider one is cast at the call site.
  register: UseFormRegister<RegistrationFields>;
  errors: FieldErrors<RegistrationFields>;
}) {
  return (
    <>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-ink">I am registering as</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {SIGNUP_ROLES.map((option) => (
            <label
              key={option}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-line bg-surface px-3 py-2 text-center text-sm font-medium text-ink-soft transition-colors hover:border-line-strong has-checked:border-primary has-checked:bg-primary-soft has-checked:text-primary-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
            >
              <input type="radio" value={option} className="sr-only" {...register('role')} />
              {SIGNUP_ROLE_LABEL[option]}
            </label>
          ))}
        </div>
        {role !== 'student' && <p className="mt-2 text-sm text-ink-muted">Staff access is granted by an administrator after checking your details.</p>}
      </fieldset>
      {role === 'student' ? (
        <Field key="regNo" label="Registration number" error={errors.regNo?.message}>
          <Input autoComplete="off" autoCapitalize="characters" className="num" {...register('regNo')} />
        </Field>
      ) : (
        <Field key="staffNo" label="Staff number" error={errors.staffNo?.message}>
          <Input autoComplete="off" autoCapitalize="characters" className="num" {...register('staffNo')} />
        </Field>
      )}
    </>
  );
}

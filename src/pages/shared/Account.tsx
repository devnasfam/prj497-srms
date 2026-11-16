import { useState, type FormEvent, type ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { ACTIONS } from '@shared/actions';
import { COLLECTIONS, ROLE_LABEL, type DepartmentDoc, type StudentDoc, type UserDoc } from '@shared/models';
import { useAuth, useProfile } from '@/auth/context';
import { getDocById, useAction, useAsync } from '@/lib/data';
import { EMPTY, formatDate } from '@/lib/format';
import { AccountStatusBadge, Button, Card, CardHeader, Field, Input, PageHeader } from '@/ui';
import { PasswordForm } from './PasswordForm';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-0.5 px-5 py-3 sm:min-h-12 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words text-ink">{children}</dd>
    </div>
  );
}

/** A settings row: what it is on the left, the control on the right. */
function Setting({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t border-line py-8 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function PhoneForm({ profile }: { profile: UserDoc }) {
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [error, setError] = useState<string>();
  const update = useAction('profile.update', { successMessage: 'Phone number saved.' });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = ACTIONS['profile.update'].input.safeParse({ phone });
    setError(parsed.success ? undefined : parsed.error.issues[0]?.message);
    if (parsed.success) void update.run(parsed.data);
  };

  return (
    <form onSubmit={submit} noValidate className="flex max-w-sm flex-col gap-3 sm:flex-row sm:items-end">
      <Field label="Phone number" optional error={error} className="flex-1">
        <Input type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="num" />
      </Field>
      <Button type="submit" variant="secondary" loading={update.pending}>Save</Button>
    </form>
  );
}

export default function Account() {
  const profile = useProfile();
  const { firebaseUser, signOut } = useAuth();
  const record = useAsync(`account:${profile.uid}`, async () => {
    const [student, department] = await Promise.all([
      profile.studentId ? getDocById<StudentDoc>(COLLECTIONS.students, profile.studentId) : null,
      profile.departmentId ? getDocById<DepartmentDoc>(COLLECTIONS.departments, profile.departmentId) : null,
    ]);
    return { student, department };
  });
  const student = record.data?.student;

  return (
    <>
      <PageHeader
        title="Account"
        description="Your details as the registry holds them. To correct a name or email, contact the registry."
        actions={<Button variant="secondary" leftIcon={<LogOut aria-hidden className="size-4" />} onClick={() => void signOut()}>Sign out</Button>}
      />
      <Card padded={false}>
        <CardHeader divided title={profile.fullName} description={`${ROLE_LABEL[profile.role]} account`} action={<AccountStatusBadge status={profile.status} />} />
        <dl className="divide-y divide-line">
          <Detail label="Email">{profile.email}</Detail>
          {profile.staffNo && <Detail label="Staff number"><span className="num">{profile.staffNo}</span></Detail>}
          {student && <Detail label="Registration number"><span className="num">{student.regNo}</span></Detail>}
          {student && <Detail label="Level"><span className="num">{student.level}</span></Detail>}
          {profile.departmentId && <Detail label="Department">{record.data?.department?.name ?? EMPTY}</Detail>}
          <Detail label="Account created"><span className="num">{formatDate(profile.createdAt)}</span></Detail>
        </dl>
      </Card>
      <div className="mt-8">
        <Setting title="Contact" description="The only detail you can change yourself.">
          <PhoneForm profile={profile} />
        </Setting>
        {firebaseUser && (
          <Setting title="Password" description="You will be asked for your current password first.">
            <PasswordForm user={firebaseUser} />
          </Setting>
        )}
      </div>
    </>
  );
}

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
    <div>
      <dt className="text-xs tracking-wide text-ink-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm break-words text-ink">{children}</dd>
    </div>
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
      <Card>
        <CardHeader title="Profile" />
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Full name">{profile.fullName}</Detail>
          <Detail label="Email">{profile.email}</Detail>
          <Detail label="Role">{ROLE_LABEL[profile.role]}</Detail>
          <Detail label="Status"><AccountStatusBadge status={profile.status} /></Detail>
          {profile.staffNo && <Detail label="Staff number"><span className="num">{profile.staffNo}</span></Detail>}
          {student && <Detail label="Registration number"><span className="num">{student.regNo}</span></Detail>}
          {student && <Detail label="Level"><span className="num">{student.level}</span></Detail>}
          {profile.departmentId && <Detail label="Department">{record.data?.department?.name ?? EMPTY}</Detail>}
          <Detail label="Account created">{formatDate(profile.createdAt)}</Detail>
        </dl>
      </Card>
      <Card className="mt-5">
        <CardHeader title="Contact" description="The only detail you can change yourself." />
        <PhoneForm profile={profile} />
      </Card>
      {firebaseUser && (
        <Card className="mt-5">
          <CardHeader title="Password" description="You will be asked for your current password first." />
          <PasswordForm user={firebaseUser} />
        </Card>
      )}
    </>
  );
}

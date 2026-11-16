import { useState } from 'react';
import { ROLE_LABEL, type DepartmentDoc, type StaffRole, type UserDoc } from '@shared/models';
import { useAction } from '@/lib/data';
import { AccountStatusBadge, Button, ConfirmDialog, Field, Input, Modal, Select } from '@/ui';
import { AccountControls } from './AccountControls';
import { CopyLink } from './CopyLink';
import { FormModal } from './FormModal';
import { ROLE_OPTIONS, toOptions } from './lookups';

export function AddStaffModal({ role, departments, onClose, onDone }: {
  role: StaffRole;
  departments: DepartmentDoc[] | undefined;
  onClose: () => void;
  onDone: (created: { name: string; setupLink: string }) => void;
}) {
  const create = useAction('users.create', { successMessage: 'Staff account created.' });
  const [form, setForm] = useState({ fullName: '', email: '', staffNo: '', role, departmentId: '' });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const submit = async () => {
    const { setupLink } = await create.call({ ...form, departmentId: form.departmentId || null });
    onDone({ name: form.fullName, setupLink });
  };

  return (
    <FormModal title="Add staff" submitLabel="Create account" onClose={onClose} onSubmit={submit}>
      <Field label="Full name"><Input required value={form.fullName} onChange={(event) => set({ fullName: event.target.value })} /></Field>
      <Field label="Email"><Input required type="email" value={form.email} onChange={(event) => set({ email: event.target.value })} /></Field>
      <Field label="Staff number"><Input required value={form.staffNo} onChange={(event) => set({ staffNo: event.target.value })} className="num" /></Field>
      <Field label="Role"><Select value={form.role} onChange={(event) => set({ role: event.target.value as StaffRole })} options={ROLE_OPTIONS} /></Field>
      <Field label="Department" optional>
        <Select value={form.departmentId} onChange={(event) => set({ departmentId: event.target.value })} placeholder="None" options={toOptions(departments)} />
      </Field>
    </FormModal>
  );
}

export function SetupLinkModal({ name, link, onClose }: { name: string; link: string; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title="Setup link" description={`Send this to ${name}. It is shown only once.`} footer={<Button onClick={onClose}>Done</Button>}>
      <CopyLink link={link} />
    </Modal>
  );
}

export function ManageStaffModal({ user, onClose, onChanged }: { user: UserDoc; onClose: () => void; onChanged: () => void }) {
  const setRole = useAction('users.setRole', { successMessage: 'Role changed.' });
  const [role, setRoleChoice] = useState(user.role as StaffRole);
  const [confirming, setConfirming] = useState(false);

  return (
    <Modal open onClose={onClose} title={user.fullName} description={user.email} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <div className="grid gap-5">
        <div className="flex items-center gap-2 text-sm text-ink-soft">
          {ROLE_LABEL[user.role]} <AccountStatusBadge status={user.status} />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Role" className="flex-1"><Select value={role} onChange={(event) => setRoleChoice(event.target.value as StaffRole)} options={ROLE_OPTIONS} /></Field>
          <Button variant="secondary" disabled={role === user.role} onClick={() => setConfirming(true)}>Change role</Button>
        </div>
        <AccountControls uid={user.uid} name={user.fullName} status={user.status} onChanged={onChanged} />
      </div>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Make ${user.fullName} ${ROLE_LABEL[role]}?`}
        body="Their access changes the next time they load a page."
        confirmLabel="Change role"
        reason={{ label: 'Reason', required: true, minLength: 3 }}
        onConfirm={async (reason) => {
          await setRole.call({ uid: user.uid, role, reason });
          onChanged();
          onClose();
        }}
      />
    </Modal>
  );
}

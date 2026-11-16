import { useState } from 'react';
import { ROLE_LABEL, type DepartmentDoc, type StaffRole, type UserDoc } from '@shared/models';
import { useAction } from '@/lib/data';
import { AccountStatusBadge, Alert, Badge, Button, ConfirmDialog, Field, Input, Modal, Select } from '@/ui';
import { AccountControls } from './AccountControls';
import { CopyLink } from './CopyLink';
import { FormModal } from './FormModal';
import { ROLE_OPTIONS, toOptions } from './lookups';

const OWNER_ONLY_HINT = 'Only the master administrator can add, change or suspend administrators.';
/** The roles this administrator may grant: Administrator is for the master administrator only. */
const grantable = (isOwner: boolean) => (isOwner ? ROLE_OPTIONS : ROLE_OPTIONS.filter((option) => option.value !== 'admin'));

export function AddStaffModal({ role, isOwner, departments, onClose, onDone }: {
  role: StaffRole;
  isOwner: boolean;
  departments: DepartmentDoc[] | undefined;
  onClose: () => void;
  onDone: (created: { name: string; setupLink: string }) => void;
}) {
  const create = useAction('users.create', { successMessage: 'Staff account created.' });
  const [form, setForm] = useState({ fullName: '', email: '', staffNo: '', role: !isOwner && role === 'admin' ? 'lecturer' : role, departmentId: '' });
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
      <Field label="Role" hint={isOwner ? undefined : OWNER_ONLY_HINT}>
        <Select value={form.role} onChange={(event) => set({ role: event.target.value as StaffRole })} options={grantable(isOwner)} />
      </Field>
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

export function ManageStaffModal({ user, isOwner, onClose, onChanged }: { user: UserDoc; isOwner: boolean; onClose: () => void; onChanged: () => void }) {
  const setRole = useAction('users.setRole', { successMessage: 'Role changed.' });
  const transfer = useAction('users.transferOwnership', { successMessage: `${user.fullName} is now the master administrator.` });
  const [role, setRoleChoice] = useState(user.role as StaffRole);
  const [confirming, setConfirming] = useState(false);
  const [transferring, setTransferring] = useState(false);
  // Why the role and suspend controls are withheld, if they are. The server enforces the same rules.
  const locked = user.owner
    ? 'The master administrator cannot be suspended or given another role. Transfer the master role first.'
    : user.role === 'admin' && !isOwner ? OWNER_ONLY_HINT : null;

  return (
    <Modal open onClose={onClose} title={user.fullName} description={user.email} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          {ROLE_LABEL[user.role]} <AccountStatusBadge status={user.status} /> {user.owner && <Badge tone="info">Master administrator</Badge>}
        </div>
        {locked ? <Alert tone="info">{locked}</Alert> : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Role" className="flex-1" hint={isOwner ? undefined : OWNER_ONLY_HINT}>
              <Select value={role} onChange={(event) => setRoleChoice(event.target.value as StaffRole)} options={grantable(isOwner)} />
            </Field>
            <Button variant="secondary" disabled={role === user.role} onClick={() => setConfirming(true)}>Change role</Button>
          </div>
        )}
        <AccountControls uid={user.uid} name={user.fullName} status={user.status} canSetStatus={!locked} onChanged={onChanged} />
        {isOwner && !user.owner && user.role === 'admin' && user.status === 'active' && (
          <div className="border-t border-line pt-4">
            <p className="mb-2 text-sm text-ink-muted">The master administrator is the one account that controls who is an administrator.</p>
            <Button variant="secondary" size="sm" onClick={() => setTransferring(true)}>Transfer master role</Button>
          </div>
        )}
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
      <ConfirmDialog
        open={transferring}
        onClose={() => setTransferring(false)}
        title={`Make ${user.fullName} the master administrator?`}
        body="You stay an administrator, but only they will be able to add, remove or suspend administrators. You cannot undo this yourself."
        confirmLabel="Transfer master role"
        tone="danger"
        reason={{ label: 'Reason', required: true, minLength: 5 }}
        onConfirm={async (reason) => {
          await transfer.call({ uid: user.uid, reason });
          onChanged();
          onClose();
        }}
      />
    </Modal>
  );
}

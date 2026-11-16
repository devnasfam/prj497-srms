import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { orderBy, where } from 'firebase/firestore';
import { COLLECTIONS, STAFF_ROLES, type UserDoc } from '@shared/models';
import { useProfile } from '@/auth/context';
import { listDocs, useAsync } from '@/lib/data';
import { EMPTY } from '@/lib/format';
import { AccountStatusBadge, Alert, Badge, Button, Card, DataTable, EmptyState, PageHeader, Tabs, useTabParam, type Column } from '@/ui';
import { nameOf, ROLE_OPTIONS, useDepartments } from './people/lookups';
import { AddStaffModal, ManageStaffModal, SetupLinkModal } from './people/StaffModals';

const TABS = ROLE_OPTIONS.map((option) => ({ id: option.value, label: `${option.label}s` }));

export default function Staff() {
  const [role, setRole] = useTabParam(STAFF_ROLES);
  const departments = useDepartments();
  const isOwner = useProfile().owner === true;
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<{ name: string; setupLink: string }>();
  const [managingUid, setManagingUid] = useState<string>();

  const staff = useAsync(`staff:${role}`, async () =>
    (await listDocs<UserDoc>(COLLECTIONS.users, [where('role', '==', role), orderBy('fullName')], { pageSize: 200 })).items,
  );
  const managing = staff.data?.find((user) => user.uid === managingUid);

  const columns: Column<UserDoc>[] = [
    { key: 'name', header: 'Name', cell: (row) => <><span className="flex flex-wrap items-center gap-2"><span className="block max-w-64 truncate font-medium text-ink">{row.fullName}</span>{row.owner && <Badge tone="info">Master administrator</Badge>}</span><span className="block max-w-64 truncate text-sm text-ink-muted">{row.email}</span></> },
    { key: 'staffNo', header: 'Staff number', hideBelow: 'sm', cell: (row) => <span className="num">{row.staffNo ?? EMPTY}</span> },
    { key: 'department', header: 'Department', hideBelow: 'md', cell: (row) => nameOf(departments.data, row.departmentId) || EMPTY },
    { key: 'status', header: 'Status', cell: (row) => <AccountStatusBadge status={row.status} /> },
  ];

  return (
    <>
      <PageHeader
        title="Staff"
        description="Select a person to manage their account."
        actions={<Button leftIcon={<UserPlus aria-hidden className="size-4" />} onClick={() => setAdding(true)}>Add staff</Button>}
      />
      <div className="mb-4"><Tabs tabs={TABS} value={role} onChange={setRole} label="Staff role" /></div>
      {staff.error && <Alert tone="danger" className="mb-4">{staff.error.message}</Alert>}
      <Card padded={false}>
        <DataTable
          columns={columns}
          rows={staff.data}
          loading={staff.loading && !staff.data}
          rowKey={(row) => row.uid}
          onRowClick={(row) => setManagingUid(row.uid)}
          caption="Staff accounts"
          empty={<EmptyState title="No accounts with this role" action={<Button variant="secondary" onClick={() => setAdding(true)}>Add staff</Button>} />}
        />
      </Card>
      {adding && (
        <AddStaffModal
          role={role}
          isOwner={isOwner}
          departments={departments.data}
          onClose={() => setAdding(false)}
          onDone={(result) => { setCreated(result); staff.reload(); }}
        />
      )}
      {created && <SetupLinkModal name={created.name} link={created.setupLink} onClose={() => setCreated(undefined)} />}
      {managing && <ManageStaffModal user={managing} isOwner={isOwner} onClose={() => setManagingUid(undefined)} onChanged={staff.reload} />}
    </>
  );
}

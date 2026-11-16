import { useState } from 'react';
import { Link } from 'react-router-dom';
import { orderBy, where } from 'firebase/firestore';
import { UserPlus } from 'lucide-react';
import { COLLECTIONS, ROLE_LABEL, SIGNUP_ROLES, type DepartmentDoc, type ProgrammeDoc, type SignupDoc, type SignupRole } from '@shared/models';
import { useAction } from '@/lib/data';
import { EMPTY, formatDate } from '@/lib/format';
import { Alert, Badge, Button, Card, ConfirmDialog, DataTable, EmptyState, Field, Input, PageHeader, Select, Tabs, useTabParam, type Column } from '@/ui';
import { FormModal } from './people/FormModal';
import { toOptions, useDepartments, useProgrammes } from './people/lookups';
import { usePaged } from './people/usePaged';

const TAB_IDS = ['pending', 'decided'] as const;

const requestedRoleOf = (signup: SignupDoc): SignupRole => signup.requestedRole ?? 'student';
const numberOf = (signup: SignupDoc): string => (requestedRoleOf(signup) === 'student' ? signup.regNo : (signup.staffNo ?? EMPTY));
const ROLE_CHOICES = SIGNUP_ROLES.map((value) => ({ value, label: ROLE_LABEL[value] }));

function ApproveModal({ signup, departments, programmes, onClose, onDone }: {
  signup: SignupDoc;
  departments: DepartmentDoc[] | undefined;
  programmes: ProgrammeDoc[] | undefined;
  onClose: () => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState({ role: requestedRoleOf(signup), departmentId: '', programmeId: '', level: '' });
  const isStudent = form.role === 'student';
  const decide = useAction('signups.decide', { successMessage: isStudent ? `${signup.fullName} is now a registered student.` : `${signup.fullName} now has ${ROLE_LABEL[form.role]} access.` });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const inDepartment = (programmes ?? []).filter((programme) => programme.departmentId === form.departmentId);
  const levels = inDepartment.find((programme) => programme.id === form.programmeId)?.levels ?? [];
  // The number on the request decides which roles can be granted: a staff role needs a staff number, a student a registration number.
  const missingNumber = isStudent ? !signup.regNo : !signup.staffNo;

  const submit = async () => {
    await decide.call({
      uid: signup.uid, approve: true, role: form.role, comment: '',
      departmentId: form.departmentId || null,
      programmeId: isStudent ? form.programmeId : null,
      level: isStudent ? Number(form.level) : null,
    });
    onDone();
  };

  return (
    <FormModal
      title="Approve registration"
      description={<>{signup.fullName} · <span className="num">{numberOf(signup)}</span> · {signup.email}</>}
      submitLabel={isStudent ? 'Approve and create record' : 'Approve and grant access'}
      onClose={onClose}
      onSubmit={submit}
    >
      {isStudent && signup.regNoInUse && (
        <Alert tone="warning" title="This registration number is already in use">
          A student record or another pending request has the same number. If a record exists, approval is refused: reject this request and ask the student to activate with the email on record.
        </Alert>
      )}
      <Field label="Grant role" hint={form.role === requestedRoleOf(signup) ? 'This is the role the applicant asked for.' : `The applicant asked for ${ROLE_LABEL[requestedRoleOf(signup)]}.`}>
        <Select value={form.role} onChange={(event) => set({ role: event.target.value as SignupRole })} options={ROLE_CHOICES} />
      </Field>
      {missingNumber && (
        <Alert tone="warning">
          {isStudent
            ? 'This request has no registration number, so it cannot be approved as a student. Reject it and ask the applicant to register as a student.'
            : 'This request has no staff number, so it cannot be approved as staff. Reject it and ask the applicant to register as staff.'}
        </Alert>
      )}
      <Field label="Department" optional={!isStudent}>
        <Select required={isStudent} value={form.departmentId} onChange={(event) => set({ departmentId: event.target.value, programmeId: '', level: '' })} placeholder={isStudent ? 'Choose a department' : 'None'} options={toOptions(departments)} />
      </Field>
      {isStudent && (
        <>
          <Field label="Programme">
            <Select required value={form.programmeId} onChange={(event) => set({ programmeId: event.target.value, level: '' })} placeholder="Choose a programme" options={toOptions(inDepartment)} />
          </Field>
          <Field label="Level">
            {levels.length > 0
              ? <Select required value={form.level} onChange={(event) => set({ level: event.target.value })} placeholder="Choose a level" options={levels.map((level) => ({ value: String(level), label: String(level) }))} />
              : <Input required type="number" min={1} max={900} value={form.level} onChange={(event) => set({ level: event.target.value })} className="num" />}
          </Field>
        </>
      )}
    </FormModal>
  );
}

export default function Signups() {
  const [tab, setTab] = useTabParam(TAB_IDS);
  const departments = useDepartments();
  const programmes = useProgrammes();
  const reject = useAction('signups.decide', { successMessage: 'Request rejected. The applicant sees your comment.' });
  const [approving, setApproving] = useState<SignupDoc | null>(null);
  const [rejecting, setRejecting] = useState<SignupDoc | null>(null);

  const requests = usePaged<SignupDoc>(tab, COLLECTIONS.signups, () => [
    tab === 'pending' ? where('status', '==', 'pending') : where('status', 'in', ['approved', 'rejected']),
    orderBy('createdAt', 'desc'),
  ]);

  const columns: Column<SignupDoc>[] = [
    {
      key: 'name', header: 'Name',
      cell: (row) => (
        <>
          <span className="block max-w-56 truncate font-medium text-ink">{row.fullName}</span>
          <span className="block max-w-56 truncate text-xs text-ink-muted md:hidden">{row.email}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2 sm:hidden">
            <Badge tone={requestedRoleOf(row) === 'student' ? 'neutral' : 'info'}>{ROLE_LABEL[requestedRoleOf(row)]}</Badge>
            <span className="num text-xs text-ink-soft">{numberOf(row)}</span>
            {row.regNoInUse && <Badge tone="warning">Number already in use</Badge>}
          </span>
          {tab === 'pending' && (
            <span className="mt-2 flex gap-2 sm:hidden">
              <Button size="sm" variant="secondary" onClick={() => setRejecting(row)}>Reject</Button>
              <Button size="sm" onClick={() => setApproving(row)}>Approve</Button>
            </span>
          )}
        </>
      ),
    },
    { key: 'email', header: 'Email', hideBelow: 'md', cell: (row) => <span className="block max-w-64 truncate text-ink-soft">{row.email}</span> },
    { key: 'role', header: 'Requested role', hideBelow: 'sm', cell: (row) => <Badge tone={requestedRoleOf(row) === 'student' ? 'neutral' : 'info'}>{ROLE_LABEL[requestedRoleOf(row)]}</Badge> },
    {
      key: 'number', header: 'Reg. or staff number', hideBelow: 'sm',
      cell: (row) => (
        <span className="flex flex-wrap items-center gap-2">
          <span className="num">{numberOf(row)}</span>
          {row.regNoInUse && <Badge tone="warning">Number already in use</Badge>}
        </span>
      ),
    },
    { key: 'requested', header: 'Requested', hideBelow: 'lg', cell: (row) => <span className="num text-ink-soft">{formatDate(row.createdAt)}</span> },
    tab === 'pending'
      ? {
          key: 'actions', header: 'Decision', align: 'right', hideBelow: 'sm',
          cell: (row) => (
            <span className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={() => setRejecting(row)}>Reject</Button>
              <Button size="sm" onClick={() => setApproving(row)}>Approve</Button>
            </span>
          ),
        }
      : {
          key: 'decision', header: 'Decision',
          cell: (row) => (
            <>
              <Badge tone={row.status === 'approved' ? 'success' : 'danger'}>{row.status === 'approved' ? 'Approved' : 'Rejected'}</Badge>
              <span className="mt-1 block max-w-64 truncate text-xs text-ink-muted">
                {row.decidedByName}{row.decidedAt ? `, ${formatDate(row.decidedAt)}` : ''}{row.decisionComment ? `: ${row.decisionComment}` : ''}
              </span>
            </>
          ),
        },
  ];

  return (
    <>
      <PageHeader
        title="Registration requests"
        description="Students, lecturers and examination officers who created their own account. Approving a request grants the role and opens the portal to that account."
        breadcrumbs={[{ label: 'Students', to: '/admin/students' }, { label: 'Registration requests' }]}
      />
      <div className="mb-4">
        <Tabs label="Registration requests" value={tab} onChange={setTab} tabs={[{ id: 'pending', label: 'Pending', count: tab === 'pending' ? requests.items?.length : undefined }, { id: 'decided', label: 'Decided' }]} />
      </div>
      {requests.error && <Alert tone="danger" className="mb-4">{requests.error.message}</Alert>}
      <Card padded={false}>
        <DataTable
          columns={columns}
          rows={requests.items}
          loading={requests.loading}
          rowKey={(row) => row.uid}
          caption="Registration requests"
          empty={
            <EmptyState
              icon={UserPlus}
              title={tab === 'pending' ? 'No requests are waiting' : 'No decisions yet'}
              body={tab === 'pending' ? 'New sign-ups appear here once the applicant has verified their email.' : 'Approved and rejected requests are listed here.'}
              action={tab === 'pending' ? <Link to="/admin/students" className="text-sm font-medium text-primary-ink underline-offset-2 hover:underline">View student records</Link> : undefined}
            />
          }
        />
      </Card>
      {requests.hasMore && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" loading={requests.moreBusy} onClick={requests.loadMore}>Load more</Button>
        </div>
      )}

      {approving && (
        <ApproveModal signup={approving} departments={departments.data} programmes={programmes.data} onClose={() => setApproving(null)} onDone={requests.reload} />
      )}
      <ConfirmDialog
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        title="Reject registration"
        body={rejecting ? `${rejecting.fullName} (${numberOf(rejecting)}) will see your comment and can correct the details and send them again.` : undefined}
        confirmLabel="Reject request"
        tone="danger"
        reason={{ label: 'Comment for the applicant', required: true, minLength: 5 }}
        onConfirm={async (comment) => {
          if (!rejecting) return;
          await reject.call({ uid: rejecting.uid, approve: false, departmentId: null, programmeId: null, level: null, comment });
          requests.reload();
        }}
      />
    </>
  );
}

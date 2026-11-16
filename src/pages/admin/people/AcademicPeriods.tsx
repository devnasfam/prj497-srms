import { useState } from 'react';
import { Plus } from 'lucide-react';
import { orderBy } from 'firebase/firestore';
import { COLLECTIONS, PERIOD_STATUSES, type PeriodStatus, type SemesterDoc, type SessionDoc } from '@shared/models';
import { listDocs, useAction, useAsync, type AsyncState } from '@/lib/data';
import { formatIsoDate } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, DataTable, EmptyState, Field, Input, Select, type Column } from '@/ui';
import { FormModal } from './FormModal';
import { titleCase, toOptions } from './lookups';

const STATUS_OPTIONS = PERIOD_STATUSES.map((value) => ({ value, label: titleCase(value) }));
const NUMBER_OPTIONS = [{ value: '1', label: 'First' }, { value: '2', label: 'Second' }, { value: '3', label: 'Third' }];
const addIcon = <Plus aria-hidden className="size-4" />;
const dates = (row: { startDate: string; endDate: string }) => <span className="num">{formatIsoDate(row.startDate)} to {formatIsoDate(row.endDate)}</span>;

function DatesAndStatus({ value, onChange }: {
  value: { startDate: string; endDate: string; status: PeriodStatus };
  onChange: (patch: Partial<{ startDate: string; endDate: string; status: PeriodStatus }>) => void;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts"><Input required type="date" value={value.startDate} onChange={(event) => onChange({ startDate: event.target.value })} /></Field>
        <Field label="Ends"><Input required type="date" value={value.endDate} onChange={(event) => onChange({ endDate: event.target.value })} /></Field>
      </div>
      <Field label="Status"><Select value={value.status} onChange={(event) => onChange({ status: event.target.value as PeriodStatus })} options={STATUS_OPTIONS} /></Field>
    </>
  );
}

function SessionModal({ session, onClose, onDone }: { session: SessionDoc | null; onClose: () => void; onDone: () => void }) {
  const save = useAction('sessions.save', { successMessage: 'Session saved.' });
  const [form, setForm] = useState({ name: session?.name ?? '', startDate: session?.startDate ?? '', endDate: session?.endDate ?? '', status: session?.status ?? ('upcoming' as PeriodStatus) });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const submit = async () => {
    await save.call({ id: session?.id ?? null, ...form });
    onDone();
  };
  return (
    <FormModal title={session ? 'Edit session' : 'Add session'} onClose={onClose} onSubmit={submit}>
      <Field label="Name" hint="In the form 2025/2026."><Input required pattern="\d{4}/\d{4}" value={form.name} onChange={(event) => set({ name: event.target.value })} className="num" /></Field>
      <DatesAndStatus value={form} onChange={set} />
    </FormModal>
  );
}

function SemesterModal({ semester, sessions, onClose, onDone }: { semester: SemesterDoc | null; sessions: SessionDoc[] | undefined; onClose: () => void; onDone: () => void }) {
  const save = useAction('semesters.save', { successMessage: 'Semester saved.' });
  const [form, setForm] = useState({
    sessionId: semester?.sessionId ?? '', number: String(semester?.number ?? 1), startDate: semester?.startDate ?? '', endDate: semester?.endDate ?? '', status: semester?.status ?? ('upcoming' as PeriodStatus),
  });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const submit = async () => {
    await save.call({ ...form, number: Number(form.number) as 1 | 2 | 3 });
    onDone();
  };
  return (
    <FormModal title={semester ? 'Edit semester' : 'Add semester'} onClose={onClose} onSubmit={submit}>
      <Field label="Session"><Select required disabled={Boolean(semester)} value={form.sessionId} onChange={(event) => set({ sessionId: event.target.value })} placeholder="Choose a session" options={toOptions(sessions)} /></Field>
      <Field label="Semester"><Select disabled={Boolean(semester)} value={form.number} onChange={(event) => set({ number: event.target.value })} options={NUMBER_OPTIONS} /></Field>
      <DatesAndStatus value={form} onChange={set} />
    </FormModal>
  );
}

export function PeriodsPanel({ sessions }: { sessions: AsyncState<SessionDoc[]> }) {
  const institution = useInstitution();
  const currentId = institution.settings?.currentSemesterId ?? null;
  const semesters = useAsync('semesters', async () => (await listDocs<SemesterDoc>(COLLECTIONS.semesters, [orderBy('order', 'desc')], { pageSize: 200 })).items);
  const setCurrent = useAction('semesters.setCurrent', { successMessage: 'Current semester changed.' });
  const [session, setSession] = useState<SessionDoc | null | undefined>();
  const [semester, setSemester] = useState<SemesterDoc | null | undefined>();
  const [making, setMaking] = useState<SemesterDoc>();
  const error = sessions.error ?? semesters.error;

  const sessionColumns: Column<SessionDoc>[] = [
    { key: 'name', header: 'Session', cell: (row) => <span className="num font-medium text-ink">{row.name}</span> },
    { key: 'dates', header: 'Dates', hideBelow: 'sm', cell: dates },
    { key: 'status', header: 'Status', cell: (row) => <Badge>{titleCase(row.status)}</Badge> },
  ];
  const semesterColumns: Column<SemesterDoc>[] = [
    { key: 'name', header: 'Semester', cell: (row) => <><span className="block font-medium text-ink">{row.name}</span><span className="num block text-xs text-ink-muted">{row.sessionName}</span></> },
    { key: 'dates', header: 'Dates', hideBelow: 'md', cell: dates },
    { key: 'status', header: 'Status', hideBelow: 'sm', cell: (row) => <Badge>{titleCase(row.status)}</Badge> },
    {
      key: 'current', header: 'Current', align: 'right',
      cell: (row) => row.id === currentId
        ? <Badge tone="success">Current</Badge>
        : <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); setMaking(row); }}>Make current</Button>,
    },
  ];

  return (
    <>
      {error && <Alert tone="danger" className="mb-4">{error.message}</Alert>}
      <Card padded={false}>
        <CardHeader divided title="Sessions" action={<Button size="sm" leftIcon={addIcon} onClick={() => setSession(null)}>Add session</Button>} />
        <DataTable columns={sessionColumns} rows={sessions.data} loading={sessions.loading && !sessions.data} rowKey={(row) => row.id} onRowClick={setSession} caption="Sessions" empty={<EmptyState title="No sessions yet" />} />
      </Card>
      <Card padded={false} className="mt-5">
        <CardHeader divided title="Semesters" action={<Button size="sm" leftIcon={addIcon} onClick={() => setSemester(null)}>Add semester</Button>} />
        <DataTable columns={semesterColumns} rows={semesters.data} loading={semesters.loading && !semesters.data} rowKey={(row) => row.id} onRowClick={setSemester} caption="Semesters"
          empty={<EmptyState title="No semesters yet" body="Add a session first, then its semesters." />} />
      </Card>
      {session !== undefined && <SessionModal session={session} onClose={() => setSession(undefined)} onDone={sessions.reload} />}
      {semester !== undefined && <SemesterModal semester={semester} sessions={sessions.data} onClose={() => setSemester(undefined)} onDone={semesters.reload} />}
      <ConfirmDialog
        open={Boolean(making)}
        onClose={() => setMaking(undefined)}
        title="Change the current semester?"
        body={making && `${making.sessionName}, ${making.name} becomes the current academic period for everyone.`}
        confirmLabel="Make current"
        onConfirm={async () => {
          if (!making) return;
          await setCurrent.call({ semesterId: making.id });
          institution.reload();
          semesters.reload();
          sessions.reload();
        }}
      />
    </>
  );
}

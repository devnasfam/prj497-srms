import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { orderBy, where, type QueryConstraint } from 'firebase/firestore';
import { COLLECTIONS, type StudentDoc } from '@shared/models';
import { Alert, Badge, Button, Card, DataTable, EmptyState, Input, PageHeader, Select, type Column } from '@/ui';
import { nameOf, titleCase, toOptions, useDepartments, useProgrammes, useSessions } from './people/lookups';
import { RegisterStudentModal } from './people/StudentForms';
import { usePaged } from './people/usePaged';

export default function Students() {
  const navigate = useNavigate();
  const departments = useDepartments();
  const programmes = useProgrammes();
  const sessions = useSessions();
  const [departmentId, setDepartmentId] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [level, setLevel] = useState('');
  const [search, setSearch] = useState('');
  const [prefix, setPrefix] = useState('');
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setPrefix(search.trim().toLowerCase()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const students = usePaged<StudentDoc>([departmentId, programmeId, level, prefix].join('|'), COLLECTIONS.students, () => {
    const constraints: QueryConstraint[] = [];
    // A programme belongs to one department, so the programme filter alone is enough (and has an index).
    if (programmeId) constraints.push(where('programmeId', '==', programmeId));
    else if (departmentId) constraints.push(where('departmentId', '==', departmentId));
    if (level) constraints.push(where('level', '==', Number(level)));
    if (prefix) constraints.push(where('nameLower', '>=', prefix), where('nameLower', '<=', `${prefix}`));
    return [...constraints, orderBy('nameLower')];
  });

  const programmeChoices = (programmes.data ?? []).filter((programme) => !departmentId || programme.departmentId === departmentId);
  const levels = [...new Set(programmeChoices.flatMap((programme) => programme.levels))].sort((a, b) => a - b);
  const filtered = Boolean(departmentId || programmeId || level || prefix);

  const columns: Column<StudentDoc>[] = [
    { key: 'name', header: 'Name', cell: (row) => <span className="block max-w-56 truncate font-medium text-ink">{row.fullName}</span> },
    { key: 'regNo', header: 'Reg. number', cell: (row) => <span className="num">{row.regNo}</span> },
    { key: 'department', header: 'Department', hideBelow: 'md', cell: (row) => <span className="block max-w-56 truncate text-ink-soft">{nameOf(departments.data, row.departmentId)}</span> },
    { key: 'programme', header: 'Programme', hideBelow: 'lg', cell: (row) => <span className="block max-w-56 truncate text-ink-soft">{nameOf(programmes.data, row.programmeId)}</span> },
    { key: 'level', header: 'Level', align: 'right', cell: (row) => row.level },
    { key: 'status', header: 'Status', hideBelow: 'sm', cell: (row) => <Badge tone={row.status === 'active' ? 'success' : 'neutral'}>{titleCase(row.status)}</Badge> },
  ];

  return (
    <>
      <PageHeader
        title="Students"
        description="Student records and their accounts."
        actions={<Button leftIcon={<UserPlus aria-hidden className="size-4" />} onClick={() => setRegistering(true)}>Register student</Button>}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <Input type="search" aria-label="Search by name" placeholder="Search by name" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select aria-label="Department" value={departmentId} placeholder="All departments" options={toOptions(departments.data)}
          onChange={(event) => { setDepartmentId(event.target.value); setProgrammeId(''); setLevel(''); }} />
        <Select aria-label="Programme" value={programmeId} placeholder="All programmes" options={toOptions(programmeChoices)} onChange={(event) => setProgrammeId(event.target.value)} />
        <Select aria-label="Level" value={level} placeholder="All levels" options={levels.map((value) => ({ value: String(value), label: `Level ${value}` }))} onChange={(event) => setLevel(event.target.value)} />
      </div>
      {students.error && <Alert tone="danger" className="mb-4">{students.error.message}</Alert>}
      <Card padded={false}>
        <DataTable
          columns={columns}
          rows={students.items}
          loading={students.loading}
          rowKey={(row) => row.id}
          onRowClick={(row) => void navigate(`/admin/students/${row.id}`)}
          caption="Students"
          empty={<EmptyState title={filtered ? 'No students match' : 'No students yet'} body={filtered ? 'Try a different search or filter.' : 'Register the first student to begin.'} />}
        />
      </Card>
      {students.hasMore && <div className="mt-4 flex justify-center"><Button variant="secondary" loading={students.moreBusy} onClick={students.loadMore}>Load more</Button></div>}
      {registering && (
        <RegisterStudentModal
          departments={departments.data}
          programmes={programmes.data}
          sessions={sessions.data}
          onClose={() => setRegistering(false)}
          onDone={(id) => void navigate(`/admin/students/${id}`)}
        />
      )}
    </>
  );
}

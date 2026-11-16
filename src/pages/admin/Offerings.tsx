import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Plus } from 'lucide-react';
import type { OfferingDoc } from '@shared/models';
import { formatNumber } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, Button, Card, DataTable, EmptyState, PageHeader, Select, StatusBadge, type Column } from '@/ui';
import { CreateOfferingModal } from './results/CreateOfferingModal';
import { semesterOptions, useSemesterOfferings, useSemesters } from './results/data';

const columns: Column<OfferingDoc>[] = [
  {
    key: 'course', header: 'Course',
    cell: (o) => (
      <div className="min-w-40">
        <p className="num font-medium text-ink">{o.courseCode}</p>
        <p className="max-w-72 truncate text-sm text-ink-muted">{o.courseTitle}</p>
      </div>
    ),
  },
  { key: 'lecturers', header: 'Lecturers', cell: (o) => <span className="block max-w-64 truncate text-ink-soft">{o.lecturerNames.join(', ')}</span>, hideBelow: 'md' },
  { key: 'level', header: 'Level', cell: (o) => formatNumber(o.level), align: 'right', hideBelow: 'sm' },
  { key: 'enrolment', header: 'Enrolment', cell: (o) => formatNumber(o.enrollmentCount), align: 'right' },
  { key: 'status', header: 'Status', cell: (o) => <StatusBadge status={o.status} /> },
];

export default function Offerings() {
  const navigate = useNavigate();
  const institution = useInstitution();
  const semesters = useSemesters();
  const [chosen, setChosen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const semesterId = chosen ?? institution.semester?.id ?? semesters.data?.[0]?.id ?? null;
  const offerings = useSemesterOfferings(semesterId);
  const waiting = institution.loading || semesters.loading;
  const error = semesters.error ?? offerings.error;

  return (
    <>
      <PageHeader
        title="Course offerings"
        description="Courses offered in a semester, with their lecturers and result status."
        actions={<Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setCreating(true)}>Create offering</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-72">
          <Select aria-label="Semester" value={semesterId ?? ''} onChange={(e) => setChosen(e.target.value)} options={semesterOptions(semesters.data)} />
        </div>
        {offerings.data && <p className="num text-sm text-ink-muted">{formatNumber(offerings.data.length)} {offerings.data.length === 1 ? 'offering' : 'offerings'}</p>}
      </div>
      {error && <Alert tone="danger" className="mb-4">{error.message}</Alert>}
      {!waiting && !semesterId ? (
        <EmptyState icon={BookOpen} title="No semester yet" body="Create a session and semester under Academic setup first." />
      ) : (
        <Card padded={false}>
          <DataTable
            caption="Course offerings"
            columns={columns}
            rows={offerings.data}
            loading={waiting || offerings.loading}
            rowKey={(o) => o.id}
            onRowClick={(o) => navigate(`/admin/offerings/${o.id}`)}
            empty={<EmptyState icon={BookOpen} title="No offerings in this semester" body="Create an offering to register students and collect results." />}
          />
        </Card>
      )}
      <CreateOfferingModal
        open={creating}
        onClose={() => setCreating(false)}
        semesters={semesters.data}
        defaultSemesterId={semesterId ?? ''}
        onCreated={(id) => navigate(`/admin/offerings/${id}`)}
      />
    </>
  );
}

import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { OfferingDoc } from '@shared/models';
import { Alert, Card, DataTable, EmptyState, PageHeader, Select, StatusBadge, type Column } from '@/ui';
import { EMPTY, formatNumber } from '@/lib/format';
import { periodLabel, useMyOfferings } from './data';

const progress = (o: OfferingDoc) => (o.stats ? `${formatNumber(o.stats.scored + o.stats.remarked)} of ${formatNumber(o.stats.count)}` : EMPTY);

const columns: Column<OfferingDoc>[] = [
  { key: 'course', header: 'Course', cell: (o) => (<div className="max-w-64"><span className="num font-medium">{o.courseCode}</span><span className="block truncate text-xs text-ink-muted">{o.courseTitle}</span></div>) },
  { key: 'period', header: 'Semester', cell: periodLabel, hideBelow: 'md' },
  { key: 'status', header: 'Status', cell: (o) => <StatusBadge status={o.status} /> },
  { key: 'enrolled', header: 'Enrolled', align: 'right', cell: (o) => formatNumber(o.enrollmentCount) },
  { key: 'progress', header: 'Results entered', align: 'right', cell: progress, hideBelow: 'sm' },
];

export default function Courses() {
  const navigate = useNavigate();
  const offerings = useMyOfferings();
  const [semesterId, setSemesterId] = useState('');
  const all = offerings.data ?? [];
  const semesters = [...new Map(all.map((o) => [o.semesterId, { value: o.semesterId, label: periodLabel(o) }])).values()];
  const rows = offerings.data?.filter((o) => !semesterId || o.semesterId === semesterId);

  return (
    <>
      <PageHeader title="My courses" description="Open a course to enter or view its results." />
      {offerings.error && <Alert tone="danger" title="Could not load your courses" className="mb-6">{offerings.error.message}</Alert>}
      {semesters.length > 1 && (
        <div className="mb-4 max-w-xs">
          <Select aria-label="Semester" options={semesters} placeholder="All semesters" value={semesterId} onChange={(e) => setSemesterId(e.target.value)} />
        </div>
      )}
      <Card padded={false}>
        <DataTable
          caption="My courses"
          columns={columns}
          rows={offerings.error ? [] : rows}
          loading={offerings.loading && !offerings.data}
          rowKey={(o) => o.id}
          onRowClick={(o) => navigate(`/lecturer/courses/${o.id}`)}
          empty={<EmptyState icon={BookOpen} title="No courses yet" body="Courses appear here when an administrator assigns them to you." />}
        />
      </Card>
    </>
  );
}

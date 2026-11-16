import { Send } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { OfferingDoc } from '@shared/models';
import { BATCH_STATUS_LABEL } from '@shared/workflow';
import { Alert, Card, DataTable, EmptyState, PageHeader, Tabs, useTabParam, type Column } from '@/ui';
import { EMPTY, formatDate } from '@/lib/format';
import { periodLabel, useMyOfferings } from './data';

const TAB_IDS = ['submitted', 'under_review', 'returned', 'approved', 'published'] as const;

const lastStep = (o: OfferingDoc) => {
  if (o.status === 'published') return formatDate(o.publishedAt);
  if (o.status === 'approved') return formatDate(o.approvedAt);
  if (o.status === 'returned') return formatDate(o.reviewedAt);
  if (o.status === 'under_review') return formatDate(o.reviewStartedAt);
  return EMPTY;
};

const columns: Column<OfferingDoc>[] = [
  { key: 'course', header: 'Course', cell: (o) => (<div className="max-w-64"><span className="num font-medium">{o.courseCode}</span><span className="block truncate text-xs text-ink-muted">{o.courseTitle}</span></div>) },
  { key: 'period', header: 'Semester', cell: periodLabel, hideBelow: 'lg' },
  { key: 'version', header: 'Version', align: 'right', cell: (o) => o.version },
  { key: 'submitted', header: 'Submitted', cell: (o) => formatDate(o.submittedAt) },
  { key: 'step', header: 'Last update', cell: lastStep, hideBelow: 'sm' },
  { key: 'comment', header: 'Reviewer comment', cell: (o) => <span className="block max-w-xs whitespace-normal">{o.reviewComment || EMPTY}</span> },
];

export default function Submissions() {
  const navigate = useNavigate();
  const offerings = useMyOfferings();
  const [tab, setTab] = useTabParam(TAB_IDS);
  const all = offerings.data ?? [];
  const tabs = TAB_IDS.map((id) => ({ id, label: BATCH_STATUS_LABEL[id], count: offerings.data ? all.filter((o) => o.status === id).length : undefined }));

  return (
    <>
      <PageHeader title="Submissions" description="Where each submitted result sheet stands." />
      {offerings.error && <Alert tone="danger" title="Could not load submissions" className="mb-6">{offerings.error.message}</Alert>}
      <Tabs tabs={tabs} value={tab} onChange={setTab} label="Submission status" />
      <Card padded={false}>
        <DataTable
          caption={`${BATCH_STATUS_LABEL[tab]} results`}
          columns={columns}
          rows={offerings.error ? [] : offerings.data?.filter((o) => o.status === tab)}
          loading={offerings.loading && !offerings.data}
          rowKey={(o) => o.id}
          onRowClick={(o) => navigate(`/lecturer/courses/${o.id}`)}
          empty={<EmptyState icon={Send} title={`Nothing ${BATCH_STATUS_LABEL[tab].toLowerCase()}`} body="Result sheets with this status will appear here." />}
        />
      </Card>
    </>
  );
}

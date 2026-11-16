import { useNavigate } from 'react-router-dom';
import { useAsync } from '@/lib/data';
import { Card, DataTable, EmptyState, PageHeader, Tabs, useTabParam } from '@/ui';
import { ErrorAlert } from './ErrorAlert';
import { offeringColumns, offeringsByStatus, oldestFirst, reviewPath } from './shared';

const TAB_IDS = ['pending', 'returned', 'approved', 'history'] as const;
type TabId = (typeof TAB_IDS)[number];

const LOADERS: Record<TabId, () => ReturnType<typeof offeringsByStatus>> = {
  pending: async () => {
    const [submitted, underReview] = await Promise.all([offeringsByStatus('submitted'), offeringsByStatus('under_review')]);
    return oldestFirst([...submitted, ...underReview]);
  },
  returned: () => offeringsByStatus('returned'),
  approved: () => offeringsByStatus('approved', 'approvedAt'),
  history: () => offeringsByStatus('published', 'publishedAt'),
};

const EMPTY_TEXT: Record<TabId, string> = {
  pending: 'No batches are waiting for review.',
  returned: 'No batches are with lecturers for correction.',
  approved: 'No approved batches are waiting to be published.',
  history: 'No results have been published yet.',
};

export default function Reviews() {
  const navigate = useNavigate();
  const [tab, setTab] = useTabParam(TAB_IDS);
  const list = useAsync(`officer:reviews:${tab}`, LOADERS[tab]);

  return (
    <>
      <PageHeader title="Reviews" description="Result batches submitted by lecturers." />
      <Tabs
        label="Review status"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'pending', label: 'Pending' },
          { id: 'returned', label: 'Returned' },
          { id: 'approved', label: 'Approved' },
          { id: 'history', label: 'History' },
        ]}
      />
      <ErrorAlert error={list.error} />
      <Card padded={false}>
        <DataTable
          columns={offeringColumns}
          rows={list.data}
          loading={list.loading}
          rowKey={(o) => o.id}
          onRowClick={(o) => navigate(reviewPath(o))}
          empty={<EmptyState title="Nothing here" body={EMPTY_TEXT[tab]} />}
        />
      </Card>
    </>
  );
}

import { Hammer } from 'lucide-react';
import { Card, EmptyState, PageHeader } from '@/ui';

/** Stands in for a page that has not been built yet. */
export function Placeholder({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <Card padded={false}>
        <EmptyState icon={Hammer} title="This page is being built" body="The route is wired up and the page will appear here." />
      </Card>
    </>
  );
}

import { BookOpen } from 'lucide-react';
import { Card, CardHeader, EmptyState, PageHeader, Skeleton } from '@/ui';
import { CourseStatusTable, LoadError } from './parts';
import { useStudentData } from './useStudentData';

export default function Courses() {
  const { data, loading, error, reload } = useStudentData();
  const publishedIds = new Set(data?.results.map((r) => r.id));
  const groups = (data?.semesters ?? [])
    .map((s) => ({ ...s, rows: data!.registrations.filter((r) => r.semesterId === s.id) }))
    .filter((g) => g.rows.length > 0);

  return (
    <>
      <PageHeader title="My courses" description="Every course you have registered, newest semester first." />
      {error && <LoadError error={error} retry={reload} />}
      {loading && !data && <Skeleton className="h-48 w-full" />}
      {data && groups.length === 0 && (
        <Card><EmptyState icon={BookOpen} title="No courses yet" body="Your course registrations will appear here." /></Card>
      )}
      {groups.map((g) => (
        <Card key={g.id} padded={false}>
          <CardHeader
            title={g.label}
            description={`${g.rows.length} courses, ${g.rows.filter((r) => r.status === 'registered').reduce((n, r) => n + r.units, 0)} units registered`}
            divided
          />
          <CourseStatusTable rows={g.rows} publishedIds={publishedIds} caption={`Courses for ${g.label}`} />
        </Card>
      ))}
    </>
  );
}

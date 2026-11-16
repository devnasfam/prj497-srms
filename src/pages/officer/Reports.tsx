import { useState, type ReactNode } from 'react';
import { Download, Printer } from 'lucide-react';
import type { OfferingDoc } from '@shared/models';
import { BATCH_STATUS_LABEL } from '@shared/workflow';
import { useAsync } from '@/lib/data';
import { EMPTY, formatDate, formatNumber, formatPercent, formatScore } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Button, Card, CardHeader, DataTable, EmptyState, Field, PageHeader, Select, StatusBadge, Tabs, useTabParam, type Column } from '@/ui';
import { ErrorAlert } from './ErrorAlert';
import { downloadCsv, listSemesters, offeringsOfSemester, toCsv } from './shared';
import './print.css';

const TAB_IDS = ['approval', 'outstanding', 'grades'] as const;
type TabId = (typeof TAB_IDS)[number];
type Cell = string | number | null;

interface Report {
  title: string;
  description: string;
  rows: OfferingDoc[];
  columns: Column<OfferingDoc>[];
  csvHeaders: string[];
  csvRow: (o: OfferingDoc) => Cell[];
}

const course: Column<OfferingDoc> = {
  key: 'course',
  header: 'Course',
  cell: (o) => (
    <div className="min-w-36">
      <span className="font-medium text-ink">{o.courseCode}</span>
      <div className="text-xs text-ink-muted">{o.courseTitle}</div>
    </div>
  ),
};
const lecturer: Column<OfferingDoc> = { key: 'lecturer', header: 'Lecturer', cell: (o) => o.lecturerNames.join(', ') };
const status: Column<OfferingDoc> = { key: 'status', header: 'Status', cell: (o) => <StatusBadge status={o.status} /> };
const date = (key: string, header: string, pick: (o: OfferingDoc) => number | null): Column<OfferingDoc> => ({
  key, header, cell: (o) => <span className="num whitespace-nowrap">{formatDate(pick(o))}</span>,
});
const num = (key: string, header: string, pick: (o: OfferingDoc) => ReactNode): Column<OfferingDoc> => ({ key, header, align: 'right', cell: pick });
const csvDate = (millis: number | null) => (millis === null ? '' : new Date(millis).toISOString().slice(0, 10));

function buildReport(tab: TabId, offerings: OfferingDoc[]): Report {
  if (tab === 'approval') {
    return {
      title: 'Examination approval summary',
      description: 'Every course offering with its review status.',
      rows: offerings,
      columns: [course, lecturer, status, date('submitted', 'Submitted', (o) => o.submittedAt), { key: 'reviewer', header: 'Reviewer', cell: (o) => o.reviewedByName ?? EMPTY },
        date('reviewed', 'Reviewed', (o) => o.reviewedAt), date('published', 'Published', (o) => o.publishedAt)],
      csvHeaders: ['Course', 'Title', 'Lecturer', 'Status', 'Version', 'Submitted', 'Reviewer', 'Reviewed', 'Approved', 'Published'],
      csvRow: (o) => [o.courseCode, o.courseTitle, o.lecturerNames.join('; '), BATCH_STATUS_LABEL[o.status], o.version, csvDate(o.submittedAt), o.reviewedByName, csvDate(o.reviewedAt), csvDate(o.approvedAt), csvDate(o.publishedAt)],
    };
  }
  if (tab === 'outstanding') {
    return {
      title: 'Outstanding results',
      description: 'Offerings not yet approved: drafts, submissions in review and returned batches.',
      rows: offerings.filter((o) => o.status !== 'approved' && o.status !== 'published'),
      columns: [course, lecturer, status, num('students', 'Students', (o) => formatNumber(o.enrollmentCount)), num('missing', 'Missing', (o) => formatNumber(o.stats?.missing)),
        date('submitted', 'Submitted', (o) => o.submittedAt)],
      csvHeaders: ['Course', 'Title', 'Lecturer', 'Status', 'Students', 'Missing', 'Submitted'],
      csvRow: (o) => [o.courseCode, o.courseTitle, o.lecturerNames.join('; '), BATCH_STATUS_LABEL[o.status], o.enrollmentCount, o.stats?.missing ?? null, csvDate(o.submittedAt)],
    };
  }
  const rows = offerings.filter((o) => o.stats !== null);
  const grades = [...new Set(rows.flatMap((o) => o.gradingScheme.bands.map((band) => band.grade)))];
  return {
    title: 'Grade distribution by course',
    description: 'From the statistics stored with each submitted batch.',
    rows,
    columns: [course, status, num('scored', 'Scored', (o) => formatNumber(o.stats?.scored)), ...grades.map((g) => num(`grade-${g}`, g, (o) => formatNumber(o.stats?.gradeDistribution[g] ?? 0))),
      num('average', 'Average', (o) => formatScore(o.stats?.average)), num('pass', 'Pass rate', (o) => formatPercent(o.stats?.passRate))],
    csvHeaders: ['Course', 'Title', 'Status', 'Scored', ...grades, 'Average', 'Pass rate (%)'],
    csvRow: (o) => [o.courseCode, o.courseTitle, BATCH_STATUS_LABEL[o.status], o.stats?.scored ?? null, ...grades.map((g) => o.stats?.gradeDistribution[g] ?? 0), o.stats?.average ?? null, o.stats?.passRate ?? null],
  };
}

export default function Reports() {
  const { semester: current, settings } = useInstitution();
  const [tab, setTab] = useTabParam(TAB_IDS);
  const [chosen, setChosen] = useState('');
  const semesters = useAsync('officer:reports:semesters', listSemesters);
  const semesterId = chosen || current?.id || semesters.data?.[0]?.id || '';
  const semester = semesters.data?.find((s) => s.id === semesterId);
  const offerings = useAsync(semesterId ? `officer:reports:${semesterId}` : null, () => offeringsOfSemester(semesterId));

  const report = buildReport(tab, offerings.data ?? []);
  const period = semester ? `${semester.sessionName}, ${semester.name}` : '';
  const hasRows = report.rows.length > 0;

  return (
    <>
      <PageHeader
        title="Reports"
        description="Print a report or download it as CSV."
        actions={
          <>
            <Button variant="secondary" leftIcon={<Download className="size-4" />} disabled={!hasRows}
              onClick={() => downloadCsv(`${tab}-${semesterId}.csv`, toCsv(report.csvHeaders, report.rows.map(report.csvRow)))}>
              CSV
            </Button>
            <Button leftIcon={<Printer className="size-4" />} disabled={!hasRows} onClick={() => window.print()}>Print</Button>
          </>
        }
      />
      <div className="no-print">
        <Field label="Semester" className="mb-4 max-w-sm">
          <Select
            value={semesterId}
            onChange={(event) => setChosen(event.target.value)}
            options={(semesters.data ?? []).map((s) => ({ value: s.id, label: `${s.sessionName}, ${s.name}` }))}
            disabled={semesters.loading}
          />
        </Field>
        <Tabs
          label="Report"
          value={tab}
          onChange={setTab}
          tabs={[{ id: 'approval', label: 'Approval summary' }, { id: 'outstanding', label: 'Outstanding results' }, { id: 'grades', label: 'Grade distribution' }]}
        />
      </div>
      <ErrorAlert error={semesters.error ?? offerings.error} />

      <Card padded={false}>
        <CardHeader divided title={report.title} description={[settings?.name, period, report.description].filter(Boolean).join('. ')} />
        {semesterId || semesters.loading ? (
          <DataTable
            columns={report.columns}
            rows={offerings.data ? report.rows : undefined}
            loading={offerings.loading || semesters.loading}
            rowKey={(o) => o.id}
            caption={`${report.title}, ${period}`}
            empty={<EmptyState title="Nothing to report" body="No course offerings match this report for the chosen semester." />}
          />
        ) : (
          <EmptyState title="No semesters yet" body="An administrator has not created a semester." />
        )}
      </Card>
    </>
  );
}

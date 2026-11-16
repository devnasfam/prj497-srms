import { useState } from 'react';
import { orderBy, where } from 'firebase/firestore';
import { COLLECTIONS, type ResultDoc } from '@shared/models';
import { listDocs, useAsync } from '@/lib/data';
import { useInstitution } from '@/shell/institution';
import { Alert, Field, PageHeader, Select, Tabs, useTabParam } from '@/ui';
import { ReportSheet } from './results/ReportSheet';
import { semesterLabel, semesterOptions, useDepartments, useSemesterOfferings, useSemesters, useStatusOfferings } from './results/data';
import { courseSheet, departmentSummary, gradeDistribution, outstandingResults, type Report } from './results/reportBuilders';

const TAB_IDS = ['course', 'department', 'grades', 'outstanding'] as const;

export default function Reports() {
  const institution = useInstitution();
  const [tab, setTab] = useTabParam(TAB_IDS);
  const semesters = useSemesters();
  const departments = useDepartments();
  const publishedOfferings = useStatusOfferings('published', 'publishedAt');
  const [chosenSemester, setChosenSemester] = useState<string | null>(null);
  const [chosenOffering, setChosenOffering] = useState<string | null>(null);

  const usesSemester = tab === 'department' || tab === 'grades';
  const semesterId = tab === 'outstanding' ? institution.semester?.id ?? null : chosenSemester ?? institution.semester?.id ?? semesters.data?.[0]?.id ?? null;
  const semesterOfferings = useSemesterOfferings(tab === 'course' ? null : semesterId);
  const offeringId = chosenOffering ?? publishedOfferings.data?.[0]?.id ?? null;
  const offering = publishedOfferings.data?.find((o) => o.id === offeringId) ?? null;
  const results = useAsync(tab === 'course' && offeringId ? `admin:report-results:${offeringId}` : null, async () => {
    const page = await listDocs<ResultDoc>(COLLECTIONS.results, [where('offeringId', '==', offeringId), orderBy('regNo')], { pageSize: 400 });
    return page.items;
  });

  const chosen = semesters.data?.find((s) => s.id === semesterId);
  const period = chosen ? semesterLabel(chosen) : institution.semester ? semesterLabel(institution.semester) : '';
  const rows = semesterOfferings.data;

  let report: Report | null = null;
  let emptyTitle = 'Nothing to report yet';
  if (tab === 'course') {
    report = offering && results.data ? courseSheet(offering, results.data) : null;
    emptyTitle = publishedOfferings.data?.length ? 'No students in this course' : 'No published results yet';
  } else if (tab === 'department') {
    report = rows ? departmentSummary(rows, departments.data ?? [], period) : null;
    emptyTitle = 'No published results in this semester';
  } else if (tab === 'grades') {
    report = rows ? gradeDistribution(rows, institution.settings?.gradingScheme, period) : null;
    emptyTitle = 'No published results in this semester';
  } else {
    report = rows ? outstandingResults(rows, period) : null;
    emptyTitle = institution.semester ? 'No outstanding results. Every offering is published.' : 'No current semester is set';
  }

  const loading =
    institution.loading ||
    (tab === 'course' ? publishedOfferings.loading || results.loading : semesters.loading || semesterOfferings.loading || departments.loading);
  const error = semesters.error ?? departments.error ?? publishedOfferings.error ?? semesterOfferings.error ?? results.error;

  return (
    <>
      <PageHeader title="Reports" description="Printable reports built from stored results and statistics." />
      {error && <Alert tone="danger" className="mb-4">{error.message}</Alert>}
      <div className="report-controls">
        <Tabs
          label="Reports"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'course', label: 'Course result sheet' },
            { id: 'department', label: 'Department performance' },
            { id: 'grades', label: 'Grade distribution' },
            { id: 'outstanding', label: 'Outstanding results' },
          ]}
        />
        <div className="my-4 w-full sm:max-w-md">
          {tab === 'course' && (
            <Field label="Published course">
              <Select
                value={offeringId ?? ''}
                onChange={(e) => setChosenOffering(e.target.value)}
                options={(publishedOfferings.data ?? []).map((o) => ({ value: o.id, label: `${o.courseCode} ${o.courseTitle} (${semesterLabel(o)})` }))}
              />
            </Field>
          )}
          {usesSemester && (
            <Field label="Semester">
              <Select value={semesterId ?? ''} onChange={(e) => setChosenSemester(e.target.value)} options={semesterOptions(semesters.data)} />
            </Field>
          )}
        </div>
      </div>
      <ReportSheet report={report} loading={loading} emptyTitle={emptyTitle} />
    </>
  );
}

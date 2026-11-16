import { useEffect, useMemo, useState } from 'react';
import { Download, Lock, Printer } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { COLLECTIONS, type OfferingDoc, type ResultDoc } from '@shared/models';
import { canEditScores } from '@shared/workflow';
import { useProfile } from '@/auth/context';
import { ApiError } from '@/lib/api';
import { getDocById, useAction, useAsync } from '@/lib/data';
import { formatNumber } from '@/lib/format';
import { Alert, Badge, Button, ButtonLink, Card, ConfirmDialog, EmptyState, PageHeader, Skeleton, StatusBadge } from '@/ui';
import { CorrectionModal } from './CorrectionModal';
import { ScoreTable } from './ScoreTable';
import { courseLabel, periodLabel, useOfferingResults } from './data';
import { buildRows, downloadClassSheet, parseEntry, type Entry } from './scores';

const CRUMBS = [{ label: 'My courses', to: '/lecturer/courses' }];

export default function CourseResults() {
  const { offeringId = '' } = useParams();
  return <ResultSheet key={offeringId} offeringId={offeringId} />;
}

function ResultSheet({ offeringId }: { offeringId: string }) {
  const { uid } = useProfile();
  const offering = useAsync(`lecturer-offering:${offeringId}`, () => getDocById<OfferingDoc>(COLLECTIONS.offerings, offeringId));
  const assigned = offering.data?.lecturerUids.includes(uid) ? offering.data : null;
  const results = useOfferingResults(assigned ? offeringId : null);

  if (offering.loading && !offering.data) {
    return (
      <>
        <PageHeader title="Course results" breadcrumbs={CRUMBS} />
        <Card><div className="space-y-3"><Skeleton className="h-6 w-48" /><Skeleton className="h-40 w-full" /></div></Card>
      </>
    );
  }
  if (!assigned) {
    return (
      <>
        <PageHeader title="Course results" breadcrumbs={CRUMBS} />
        <Card>
          <EmptyState
            icon={Lock}
            title="This course is not assigned to you"
            body="You can only open the results of courses you teach. If this is a mistake, ask an administrator to assign you."
            action={<ButtonLink to="/lecturer/courses" variant="secondary">Back to my courses</ButtonLink>}
          />
        </Card>
      </>
    );
  }
  return <Sheet offering={assigned} results={results} reloadOffering={offering.reload} />;
}

interface SheetProps {
  offering: OfferingDoc;
  results: ReturnType<typeof useOfferingResults>;
  reloadOffering: () => void;
}

function Sheet({ offering, results, reloadOffering }: SheetProps) {
  const editable = canEditScores(offering.status);
  const save = useAction('results.saveDraft', { successMessage: 'Draft saved.' });
  const submit = useAction('results.submit', { successMessage: 'Results submitted.' });
  const [edits, setEdits] = useState<Record<string, Entry>>({});
  const [confirming, setConfirming] = useState(false);
  const [refusal, setRefusal] = useState<string[]>([]);
  const [correcting, setCorrecting] = useState<ResultDoc | null>(null);

  const rows = useMemo(() => buildRows(results.data ?? [], edits, offering), [results.data, edits, offering]);
  const count = (state: string) => rows.filter((r) => r.state === state).length;
  const missing = count('missing');
  const invalid = count('invalid');
  const changed = rows.filter((r) => r.changed);
  const unsaved = editable ? changed.length : 0;
  const busy = save.pending || submit.pending || results.loading;

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const reload = () => {
    results.reload();
    reloadOffering();
  };
  const saveDraft = async () => {
    const saved = await save.run({ offeringId: offering.id, rows: changed.map((r) => ({ studentId: r.result.studentId, ...parseEntry(r.entry) })) });
    if (saved) reload();
  };
  const submitResults = async () => {
    setRefusal([]);
    try {
      await submit.call({ offeringId: offering.id });
    } catch (error) {
      if (error instanceof ApiError) setRefusal(error.details);
      throw error;
    }
    setEdits({});
    reload();
  };

  return (
    <>
      <PageHeader
        title={courseLabel(offering)}
        description={`${periodLabel(offering)}. ${formatNumber(offering.enrollmentCount)} enrolled.`}
        breadcrumbs={CRUMBS}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="secondary" size="sm" leftIcon={<Download className="size-4" />} disabled={!results.data?.length} onClick={() => downloadClassSheet(offering, results.data ?? [])}>
              Download class sheet (CSV)
            </Button>
            <Button variant="secondary" size="sm" leftIcon={<Printer className="size-4" />} onClick={() => window.print()}>Print</Button>
          </div>
        }
      />

      {offering.status === 'returned' && (
        <Alert tone="warning" title="Returned for correction">{offering.reviewComment || 'The examination officer returned these results.'}</Alert>
      )}
      {!editable && (
        <Alert tone="info" title="These results are locked">
          {offering.status === 'published' ? 'They are published. To change a score, request a correction on the student.' : 'They have been submitted and cannot be edited now.'}
        </Alert>
      )}
      {results.error && <Alert tone="danger" title="Could not load the results">{results.error.message}</Alert>}
      {refusal.length > 0 && (
        <Alert tone="danger" title="The results were not submitted">
          <ul className="list-disc pl-5">{refusal.map((line) => <li key={line}>{line}</li>)}</ul>
        </Alert>
      )}

      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <StatusBadge status={offering.status} />
            {editable && results.data && (
              <>
                <Badge tone="success"><span className="num">{formatNumber(count('complete'))}</span> complete</Badge>
                <Badge tone={missing ? 'warning' : 'neutral'}><span className="num">{formatNumber(missing)}</span> missing</Badge>
                <Badge tone={invalid ? 'danger' : 'neutral'}><span className="num">{formatNumber(invalid)}</span> invalid</Badge>
                {unsaved > 0 && <span className="font-medium text-warning-ink">Unsaved changes</span>}
              </>
            )}
          </div>
          {editable && (
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button variant="secondary" loading={save.pending} disabled={busy || !unsaved || invalid > 0} onClick={saveDraft}>Save draft</Button>
              <Button disabled={busy || rows.length === 0 || missing > 0 || invalid > 0 || unsaved > 0} onClick={() => setConfirming(true)}>Submit results</Button>
            </div>
          )}
        </div>
        {editable && invalid > 0 && <p className="border-b border-line px-4 py-2 text-sm text-danger">Fix the invalid scores before saving.</p>}

        {!results.data && results.loading ? (
          <div className="space-y-3 p-4"><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /></div>
        ) : rows.length === 0 ? (
          !results.error && <EmptyState title="No students registered" body="Students appear here once an administrator registers them for this course." />
        ) : (
          <ScoreTable
            offering={offering}
            rows={rows}
            editable={editable}
            onChange={(studentId, entry) => setEdits((current) => ({ ...current, [studentId]: entry }))}
            onRequestCorrection={offering.status === 'published' ? setCorrecting : undefined}
          />
        )}
      </Card>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Submit these results?"
        body={`${formatNumber(rows.length)} results for ${offering.courseCode} go to the examination officer. You cannot edit them unless they are returned.`}
        confirmLabel="Submit results"
        onConfirm={submitResults}
      />
      {correcting && <CorrectionModal key={correcting.id} offering={offering} result={correcting} onClose={() => setCorrecting(null)} />}
    </>
  );
}

import { computeResult } from '@shared/grading';
import type { OfferingDoc, ResultDoc } from '@shared/models';
import { formatNumber, formatPercent, formatScore } from '@/lib/format';
import { Alert, Card, CardHeader } from '@/ui';

interface Finding {
  regNo: string;
  name: string;
  text: string;
}

/** Recomputes every row from the batch's own policy. A preview check only: nothing is stored. */
function checkResults(offering: OfferingDoc, results: ResultDoc[]) {
  const problems: Finding[] = [];
  const notes: Finding[] = [];
  const { assessmentPolicy: policy, gradingScheme: scheme } = offering;

  for (const r of results) {
    const add = (list: Finding[], text: string) => list.push({ regNo: r.regNo, name: r.studentName, text });
    let computed;
    try {
      computed = computeResult({ ca: r.ca, exam: r.exam, remark: r.remark }, policy, scheme);
    } catch (error) {
      add(problems, error instanceof Error ? error.message : 'Could not be graded.');
      continue;
    }
    if (computed.errors.length) add(problems, computed.errors.join(' '));
    else if (!computed.complete) add(problems, 'Score is missing.');
    else if (computed.total !== r.total || computed.grade !== r.grade) {
      add(problems, `Stored ${formatScore(r.total)} ${r.grade ?? ''} but the scores give ${formatScore(computed.total)} ${computed.grade ?? ''}.`);
    }

    if (r.remark !== 'none' || r.ca === null || r.exam === null) continue;
    if (r.exam === 0 && r.ca >= policy.caMax * 0.7) add(notes, `Exam is 0 with a CA of ${r.ca}.`);
    if (r.ca === 0 && r.exam >= policy.examMax * 0.7) add(notes, `CA is 0 with an exam score of ${r.exam}.`);
    if (r.total === scheme.passMark - 1) add(notes, `Total is ${r.total}, one mark below the pass mark.`);
  }
  return { problems, notes };
}

function FindingList({ items }: { items: Finding[] }) {
  return (
    <ul className="mt-2 space-y-1 text-sm">
      {items.map((item, index) => (
        <li key={`${item.regNo}-${index}`}>
          <span className="num font-medium">{item.regNo}</span> {item.name}: {item.text}
        </li>
      ))}
    </ul>
  );
}

export function VerificationPanel({ offering, results }: { offering: OfferingDoc; results: ResultDoc[] }) {
  const { problems, notes } = checkResults(offering, results);
  const stats = offering.stats;
  const grades = offering.gradingScheme.bands.map((band) => ({ grade: band.grade, count: stats?.gradeDistribution[band.grade] ?? 0 }));
  const largest = Math.max(1, ...grades.map((g) => g.count));
  const figures: [string, string][] = [
    ['Average', formatScore(stats?.average)],
    ['Pass rate', formatPercent(stats?.passRate)],
    ['Highest', formatScore(stats?.highest)],
    ['Lowest', formatScore(stats?.lowest)],
    ['Scored', formatNumber(stats?.scored)],
    ['Missing', formatNumber(stats?.missing)],
  ];

  return (
    <Card className="mb-6">
      <CardHeader title="Verification" description={`Checked against CA ${offering.assessmentPolicy.caMax}, exam ${offering.assessmentPolicy.examMax}, pass mark ${offering.gradingScheme.passMark}.`} />
      <div className="mt-4 space-y-4">
        {problems.length === 0 ? (
          <Alert tone="success" title="All calculations verified">Every stored total and grade matches its scores.</Alert>
        ) : (
          <Alert tone="danger" title={`${problems.length} ${problems.length === 1 ? 'row needs' : 'rows need'} attention`}>
            <FindingList items={problems} />
          </Alert>
        )}
        {notes.length > 0 && (
          <Alert tone="warning" title="Worth a second look">
            <FindingList items={notes} />
          </Alert>
        )}

        {stats ? (
          <div className="grid gap-6 md:grid-cols-2">
            <dl className="grid grid-cols-3 gap-3">
              {figures.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-muted">{label}</dt>
                  <dd className="num text-lg font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="space-y-1.5" role="img" aria-label="Grade distribution">
              {grades.map((g) => (
                <div key={g.grade} className="flex items-center gap-2 text-sm">
                  <span className="w-6 font-medium text-ink">{g.grade}</span>
                  <div className="h-3 flex-1 rounded-sm bg-paper-deep">
                    <div className="h-3 rounded-sm bg-primary" style={{ width: `${(g.count / largest) * 100}%` }} />
                  </div>
                  <span className="num w-8 text-right text-ink-soft">{g.count}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">Statistics appear once the batch has been submitted.</p>
        )}
      </div>
    </Card>
  );
}

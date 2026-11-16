import type { ScoreStats } from '@shared/analytics';
import type { GradingScheme } from '@shared/grading';
import { formatNumber, formatPercent, formatScore } from '@/lib/format';
import { gradeRows } from './data';

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-paper px-3 py-2">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="num text-lg font-medium text-ink">{value}</p>
    </div>
  );
}

/** The stored statistics of one batch (or merged batches) with its grade distribution. */
export function StatsPanel({ stats, scheme }: { stats: ScoreStats; scheme?: GradingScheme | null }) {
  const rows = gradeRows(stats, scheme);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Figure label="Students" value={formatNumber(stats.count)} />
        <Figure label="Scored" value={formatNumber(stats.scored)} />
        <Figure label="Average" value={formatScore(stats.average)} />
        <Figure label="Pass rate" value={formatPercent(stats.passRate)} />
        <Figure label="Highest" value={formatScore(stats.highest)} />
        <Figure label="Lowest" value={formatScore(stats.lowest)} />
        <Figure label="Passed" value={formatNumber(stats.passed)} />
        <Figure label="Failed" value={formatNumber(stats.failed)} />
      </div>
      {(stats.remarked > 0 || stats.missing > 0) && (
        <p className="text-sm text-ink-muted">
          <span className="num">{formatNumber(stats.remarked)}</span> with a remark code, <span className="num">{formatNumber(stats.missing)}</span> without a score.
        </p>
      )}
      {rows.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-ink">Grade distribution</p>
          <ul className="space-y-1.5">
            {rows.map((row) => (
              <li key={row.grade} className="flex items-center gap-3 text-sm">
                <span className="w-8 font-medium text-ink">{row.grade}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper-deep">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${stats.scored ? (row.count / stats.scored) * 100 : 0}%` }} />
                </span>
                <span className="num w-10 text-right text-ink-soft">{formatNumber(row.count)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

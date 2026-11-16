import type { ScoreStats } from '@shared/analytics';
import type { GradingScheme } from '@shared/grading';
import { formatNumber, formatPercent, formatScore } from '@/lib/format';
import { gradeRows } from './data';
import { StatBand } from './StatBand';

/** The stored statistics of one batch (or merged batches) with its grade distribution. */
export function StatsPanel({ stats, scheme }: { stats: ScoreStats; scheme?: GradingScheme | null }) {
  const rows = gradeRows(stats, scheme);
  const peak = Math.max(1, ...rows.map((row) => row.count));
  return (
    <div className="space-y-5">
      <StatBand
        flush
        items={[
          { label: 'Students', value: formatNumber(stats.count) },
          { label: 'Scored', value: formatNumber(stats.scored) },
          { label: 'Average', value: formatScore(stats.average) },
          { label: 'Pass rate', value: formatPercent(stats.passRate) },
          { label: 'Highest', value: formatScore(stats.highest) },
          { label: 'Lowest', value: formatScore(stats.lowest) },
          { label: 'Passed', value: formatNumber(stats.passed) },
          { label: 'Failed', value: formatNumber(stats.failed) },
        ]}
      />
      {(stats.remarked > 0 || stats.missing > 0) && (
        <p className="text-sm text-ink-muted">
          <span className="num">{formatNumber(stats.remarked)}</span> with a remark code, <span className="num">{formatNumber(stats.missing)}</span> without a score.
        </p>
      )}
      {rows.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-ink">Grade distribution</p>
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.grade} className="flex items-center gap-3 text-sm">
                <span className="w-6 font-medium text-ink">{row.grade}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-deep">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${(row.count / peak) * 100}%` }} />
                </span>
                <span className="num w-8 text-right text-ink-soft">{formatNumber(row.count)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

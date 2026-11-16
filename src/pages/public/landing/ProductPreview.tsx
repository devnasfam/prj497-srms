import { StatusBadge } from '@/ui';
import type { BatchStatus } from '@shared/workflow';

/** A miniature of the student result sheet and two staff panels. Every figure is sample data. */
const POINTS: Record<string, number> = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };
const COURSES = [
  { code: 'CSC 301', title: 'Data Structures and Algorithms', units: 3, score: 74, grade: 'A' },
  { code: 'CSC 303', title: 'Operating Systems', units: 3, score: 66, grade: 'B' },
  { code: 'CSC 305', title: 'Database Systems', units: 2, score: 58, grade: 'C' },
  { code: 'MTH 301', title: 'Numerical Analysis', units: 3, score: 71, grade: 'A' },
  { code: 'GST 301', title: 'Entrepreneurship Studies', units: 2, score: 63, grade: 'B' },
];
const UNITS = COURSES.reduce((sum, c) => sum + c.units, 0);
const GPA = COURSES.reduce((sum, c) => sum + c.units * (POINTS[c.grade] ?? 0), 0) / UNITS;

const BARS = [
  { grade: 'A', n: 9 }, { grade: 'B', n: 14 }, { grade: 'C', n: 11 }, { grade: 'D', n: 5 }, { grade: 'E', n: 3 }, { grade: 'F', n: 2 },
];
const AXIS_MAX = 15;
const BATCHES: { code: string; status: BatchStatus }[] = [
  { code: 'CSC 301', status: 'published' },
  { code: 'CSC 303', status: 'approved' },
  { code: 'CSC 305', status: 'under_review' },
  { code: 'MTH 301', status: 'draft' },
];

const TH = 'px-2 py-2 text-xs font-medium text-ink-muted';
const PANEL = 'rounded-lg border border-line bg-surface p-4 shadow-card';

export function ProductPreview() {
  return (
    <figure className="mx-auto w-full max-w-xl" aria-label="A sample result sheet, a grade distribution chart and a list of result batches. All figures are illustrative.">
      <div aria-hidden className="overflow-hidden rounded-lg border border-line bg-surface shadow-pop">
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            <p className="font-serif text-xl leading-tight font-medium text-ink">Statement of Result</p>
            <p className="mt-0.5 truncate text-xs text-ink-muted">Sample student, CSC/22/014. 300 level, first semester</p>
          </div>
          <StatusBadge status="published" />
        </div>
        <table className="num w-full table-fixed border-t border-line text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th className={`${TH} w-24 pl-5`}>Code</th>
              <th className={TH}>Course</th>
              <th className={`${TH} w-12 text-right`}>Units</th>
              <th className={`${TH} w-12 text-right`}>Score</th>
              <th className={`${TH} w-16 pr-5 text-right`}>Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {COURSES.map((c) => (
              <tr key={c.code}>
                <td className="py-2 pr-2 pl-5 font-medium whitespace-nowrap text-ink">{c.code}</td>
                <td className="truncate px-2 py-2 text-ink-soft">{c.title}</td>
                <td className="px-2 py-2 text-right text-ink-soft">{c.units}</td>
                <td className="px-2 py-2 text-right text-ink">{c.score}</td>
                <td className="py-2 pr-5 pl-2 text-right font-semibold text-ink">{c.grade}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="num grid grid-cols-3 divide-x divide-line border-t border-line-strong bg-paper">
          {[['Units', String(UNITS)], ['GPA', GPA.toFixed(2)], ['Scale', '5.00']].map(([label, value]) => (
            <div key={label} className="px-5 py-3">
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd className="text-xl font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div aria-hidden className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className={PANEL}>
          <p className="text-sm font-semibold text-ink">Grade distribution</p>
          <p className="text-xs text-ink-muted">CSC 301, 44 students</p>
          <svg viewBox="0 0 240 104" className="num mt-2 w-full">
            {[0, 5, 10, 15].map((tick) => {
              const y = 80 - (tick / AXIS_MAX) * 72;
              return (
                <g key={tick}>
                  <line x1="20" x2="240" y1={y} y2={y} className={tick === 0 ? 'stroke-line-strong' : 'stroke-line'} />
                  <text x="14" y={y + 3} textAnchor="end" className="fill-ink-muted text-[9px]">{tick}</text>
                </g>
              );
            })}
            {BARS.map((bar, index) => {
              const height = (bar.n / AXIS_MAX) * 72;
              return (
                <g key={bar.grade} transform={`translate(${index * 36 + 28}, 0)`}>
                  <rect y={80 - height} width="22" height={height} rx="2" className="fill-chart-1" />
                  <text x="11" y="96" textAnchor="middle" className="fill-ink-muted text-[10px]">{bar.grade}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className={PANEL}>
          <p className="text-sm font-semibold text-ink">Result batches</p>
          <p className="text-xs text-ink-muted">Where each course stands</p>
          <ul className="mt-2 divide-y divide-line">
            {BATCHES.map((batch) => (
              <li key={batch.code} className="num flex items-center justify-between py-1.5 text-sm text-ink-soft">
                {batch.code}
                <StatusBadge status={batch.status} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-ink-muted">Illustrative sample data, drawn with the app’s own components.</figcaption>
    </figure>
  );
}

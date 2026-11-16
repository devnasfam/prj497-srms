/** An illustration of the product, drawn in HTML and SVG. Every figure in it is invented. */
const ROWS = [
  { reg: 'CSC/21/014', ca: 24, exam: 52, grade: 'A' },
  { reg: 'CSC/21/027', ca: 19, exam: 44, grade: 'B' },
  { reg: 'CSC/21/033', ca: 21, exam: 31, grade: 'C' },
  { reg: 'CSC/21/041', ca: 12, exam: 30, grade: 'E' },
];
const BARS = [
  { grade: 'A', n: 9 }, { grade: 'B', n: 14 }, { grade: 'C', n: 11 }, { grade: 'D', n: 5 }, { grade: 'E', n: 3 }, { grade: 'F', n: 2 },
];
const TALLEST = Math.max(...BARS.map((b) => b.n));

export function ProductPreview() {
  return (
    <figure className="relative mx-auto w-full max-w-xl" aria-label="Illustration of a result entry sheet and a grade distribution chart. Figures are illustrative.">
      <div aria-hidden className="rounded-lg border border-line bg-surface shadow-pop">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <p className="font-serif text-lg leading-tight font-medium text-ink">CSC 301 · Result entry</p>
            <p className="text-xs text-ink-muted">First semester · 44 students</p>
          </div>
          <span className="rounded-sm bg-warning-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-warning-ink">Under review</span>
        </div>
        <table className="num w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-paper text-left text-[0.6875rem] tracking-wide text-ink-muted uppercase">
              <th className="px-4 py-2 font-medium">Reg. no.</th>
              <th className="px-2 py-2 text-right font-medium">CA</th>
              <th className="px-2 py-2 text-right font-medium">Exam</th>
              <th className="px-2 py-2 text-right font-medium">Total</th>
              <th className="px-4 py-2 text-right font-medium">Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {ROWS.map((row) => (
              <tr key={row.reg}>
                <td className="px-4 py-2 text-ink-soft">{row.reg}</td>
                <td className="px-2 py-2 text-right">{row.ca}</td>
                <td className="px-2 py-2 text-right">{row.exam}</td>
                <td className="px-2 py-2 text-right font-medium">{row.ca + row.exam}</td>
                <td className="px-4 py-2 text-right font-medium text-success-ink">{row.grade}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div aria-hidden className="mt-4 ml-auto w-[78%] rounded-lg border border-line bg-surface p-4 shadow-pop sm:-mt-6 sm:mr-[-1.5rem] sm:w-64 lg:absolute lg:right-0 lg:-bottom-16">
        <p className="text-xs font-medium text-ink">Grade distribution</p>
        <svg viewBox="0 0 216 96" className="mt-2 w-full">
          {BARS.map((bar, index) => {
            const height = (bar.n / TALLEST) * 70;
            return (
              <g key={bar.grade} transform={`translate(${index * 36 + 6}, 0)`}>
                <rect y={76 - height} width="24" height={height} rx="2" className={bar.grade === 'F' ? 'fill-line-strong' : 'fill-chart-2'} />
                <text x="12" y="92" textAnchor="middle" className="fill-ink-muted text-[10px]">{bar.grade}</text>
              </g>
            );
          })}
          <line x1="0" x2="216" y1="76.5" y2="76.5" className="stroke-line-strong" />
        </svg>
      </div>
      <figcaption className="mt-3 text-xs text-ink-muted lg:mt-20">Illustrative figures, not real student data.</figcaption>
    </figure>
  );
}

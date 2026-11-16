/** A miniature of a course analytics panel. Every figure is sample data. */
const COURSES = [
  { code: 'CSC 301', pass: 91 },
  { code: 'CSC 303', pass: 84 },
  { code: 'CSC 305', pass: 77 },
  { code: 'MTH 301', pass: 68 },
];
const STATS = [
  { label: 'Students graded', value: '176' },
  { label: 'Pass rate', value: '80%' },
  { label: 'Mean score', value: '61.4' },
];

export function AnalyticsPreview() {
  return (
    <figure aria-label="A sample analytics panel with three summary figures and pass rates for four courses. All figures are illustrative.">
      <div aria-hidden className="overflow-hidden rounded-lg border border-line bg-surface shadow-card">
        <dl className="num grid grid-cols-3 divide-x divide-line border-b border-line">
          {STATS.map((stat) => (
            <div key={stat.label} className="px-4 py-4 sm:px-5">
              <dt className="text-xs text-ink-muted">{stat.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
        <div className="px-4 py-4 sm:px-5">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold text-ink">Pass rate by course</p>
            <p className="num text-xs text-ink-muted">0 to 100%</p>
          </div>
          <ul className="num mt-3 space-y-3">
            {COURSES.map((course) => (
              <li key={course.code} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
                <span className="text-ink-soft">{course.code}</span>
                <span className="h-2 rounded-sm bg-paper-deep"><span className="block h-2 rounded-sm bg-primary" style={{ width: `${course.pass}%` }} /></span>
                <span className="text-right font-medium text-ink">{course.pass}%</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-ink-muted">Illustrative sample data.</figcaption>
    </figure>
  );
}

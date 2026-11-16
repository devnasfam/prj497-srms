/**
 * Recharts with the theme applied. Each chart takes plain arrays and fills
 * its parent's width. Put one inside <ChartCard>, which handles the empty state.
 */
import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardHeader } from './Card';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';

/**
 * Status colours, shared with the badges: a slice or bar named after a workflow
 * status, an account status or a pass/fail outcome always gets the same token.
 */
const STATUS_COLOR: Record<string, string> = {
  draft: 'var(--color-neutral)',
  submitted: 'var(--color-warning)',
  'under review': 'color-mix(in srgb, var(--color-warning) 55%, var(--color-surface))',
  returned: 'var(--color-danger)',
  approved: 'var(--color-primary)',
  published: 'var(--color-success)',
  pass: 'var(--color-success)',
  passed: 'var(--color-success)',
  fail: 'var(--color-danger)',
  failed: 'var(--color-danger)',
  active: 'var(--color-success)',
  suspended: 'var(--color-warning)',
  deactivated: 'var(--color-neutral)',
};
const statusColor = (name: string): string | undefined => STATUS_COLOR[name.trim().toLowerCase().replace(/_/g, ' ')];

const CHART_COLORS = [
  'var(--color-chart-1)', 'var(--color-chart-2)', 'var(--color-chart-3)',
  'var(--color-chart-4)', 'var(--color-chart-5)', 'var(--color-chart-6)',
] as const;
const colorAt = (index: number) => CHART_COLORS[index % CHART_COLORS.length];

const AXIS = { stroke: 'var(--color-line-strong)', tick: { fill: 'var(--color-ink-muted)', fontSize: 12 }, tickLine: false, tickMargin: 6 } as const;
const GRID = { vertical: false, stroke: 'var(--color-line)', strokeWidth: 1 } as const;
const legendText = (value: string) => <span style={{ color: 'var(--color-ink-soft)', fontSize: 12 }}>{value}</span>;
const LEGEND = { iconType: 'square', iconSize: 8, formatter: legendText, wrapperStyle: { paddingTop: 8 } } as const;
const TOOLTIP = {
  contentStyle: { background: 'var(--color-surface)', border: '1px solid var(--color-line)', borderRadius: 6, boxShadow: 'var(--shadow-pop)', fontSize: 13, padding: '6px 10px' },
  labelStyle: { color: 'var(--color-ink-muted)', fontSize: 12 },
  itemStyle: { color: 'var(--color-ink)' },
  cursor: { fill: 'var(--color-paper-deep)' },
} as const;

export type ChartRow = Record<string, string | number | null>;
export interface Series {
  /** The field of each row to plot. */
  key: string;
  /** Legend and tooltip name. */
  label: string;
  /** A CSS colour; defaults to the theme series colours in order. */
  color?: string;
}

export interface CartesianProps {
  data: ChartRow[];
  /** The field used for the category axis. */
  xKey: string;
  series: Series[];
  /** Described to screen readers, e.g. "Grade distribution for CSC 301". */
  label: string;
  height?: number;
  /** Fix the value axis, e.g. [0, 100] for scores or [0, 5] for GPA. */
  domain?: [number, number];
}

function Frame({ label, height, children }: { label: string; height: number; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className="num w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
    </div>
  );
}

export function Bars({ data, xKey, series, label, height = 260, domain }: CartesianProps) {
  return (
    <Frame label={label} height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey={xKey} {...AXIS} />
        <YAxis {...AXIS} axisLine={false} allowDecimals={false} domain={domain} />
        <Tooltip {...TOOLTIP} />
        {series.length > 1 && <Legend {...LEGEND} />}
        {series.map((s, index) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color ?? statusColor(s.label) ?? colorAt(index)} radius={[2, 2, 0, 0]} maxBarSize={36} />
        ))}
      </BarChart>
    </Frame>
  );
}

export function Lines({ data, xKey, series, label, height = 260, domain }: CartesianProps) {
  return (
    <Frame label={label} height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey={xKey} {...AXIS} />
        <YAxis {...AXIS} axisLine={false} domain={domain} />
        <Tooltip {...TOOLTIP} cursor={{ stroke: 'var(--color-line-strong)' }} />
        {series.length > 1 && <Legend {...LEGEND} />}
        {series.map((s, index) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color ?? colorAt(index)} strokeWidth={1.75} dot={{ r: 2.5, strokeWidth: 1.5, fill: 'var(--color-surface)' }} activeDot={{ r: 4 }} connectNulls />
        ))}
      </LineChart>
    </Frame>
  );
}

export interface DonutProps {
  data: { name: string; value: number; color?: string }[];
  label: string;
  height?: number;
}

export function Donut({ data, label, height = 260 }: DonutProps) {
  return (
    <Frame label={label} height={height}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="86%" paddingAngle={1} stroke="var(--color-surface)" strokeWidth={2}>
          {data.map((slice, index) => (
            <Cell key={slice.name} fill={slice.color ?? statusColor(slice.name) ?? colorAt(index)} />
          ))}
        </Pie>
        <Tooltip contentStyle={TOOLTIP.contentStyle} itemStyle={TOOLTIP.itemStyle} />
        <Legend {...LEGEND} />
      </PieChart>
    </Frame>
  );
}

export interface ChartCardProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  loading?: boolean;
  /** True when there is no data to plot: shows the empty state instead of children. */
  empty?: boolean;
  emptyTitle?: string;
  emptyBody?: ReactNode;
  children: ReactNode;
}

export function ChartCard({ title, description, action, loading, empty, emptyTitle = 'No data yet', emptyBody, children }: ChartCardProps) {
  return (
    <Card>
      <CardHeader title={title} description={description} action={action} />
      {loading ? <Skeleton className="h-64 w-full" /> : empty ? <EmptyState title={emptyTitle} body={emptyBody} /> : children}
    </Card>
  );
}

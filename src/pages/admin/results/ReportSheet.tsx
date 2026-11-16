import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { EMPTY, formatDateTime, formatNumber } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Button, Card, EmptyState, Skeleton } from '@/ui';
import { downloadCsv } from './csv';
import type { Cell, Report } from './reportBuilders';
import './print.css';

const show = (cell: Cell) => (cell === null || cell === '' ? EMPTY : typeof cell === 'number' ? formatNumber(cell) : cell);

/** One printable report: institution heading, table, Print and Download CSV. */
export function ReportSheet({ report, loading, emptyTitle }: { report: Report | null; loading: boolean; emptyTitle: string }) {
  const { settings } = useInstitution();
  const [generatedAt] = useState(() => Date.now());
  if (loading) return <Skeleton className="h-64 w-full" />;
  if (!report || report.rows.length === 0) return <EmptyState title={emptyTitle} />;

  return (
    <>
      <div className="report-controls mb-3 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" leftIcon={<Download aria-hidden className="size-4" />} onClick={() => downloadCsv(report.filename, report.headers, report.rows)}>
          Download CSV
        </Button>
        <Button leftIcon={<Printer aria-hidden className="size-4" />} onClick={() => window.print()}>Print</Button>
      </div>
      <Card className="report-print">
        <div className="mb-4 border-b border-line pb-4">
          <p className="font-serif text-xl font-medium text-ink">{settings?.name ?? ''}</p>
          <p className="mt-1 text-base font-medium text-ink">{report.title}</p>
          <p className="num text-sm text-ink-soft">{report.subtitle}</p>
          <p className="num mt-1 text-xs text-ink-muted">Generated {formatDateTime(generatedAt)}</p>
          {settings?.isDemo && <p className="mt-1 text-xs font-medium text-warning-ink">Demonstration data</p>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-sm">
            <thead>
              <tr>
                {report.headers.map((h) => <th key={h} scope="col" className="border-b border-line-strong px-2 py-2 text-left font-medium text-ink-soft">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className={`border-b border-line px-2 py-1.5 text-ink ${typeof cell === 'number' ? 'num text-right' : ''}`}>{show(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {report.note && <p className="num mt-3 text-xs text-ink-muted">{report.note}</p>}
      </Card>
    </>
  );
}

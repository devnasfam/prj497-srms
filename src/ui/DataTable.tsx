import type { ReactNode } from 'react';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';
import { cx } from './cx';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** 'right' for figures (adds tabular numerals). */
  align?: 'left' | 'right' | 'center';
  /** A width class, e.g. 'w-24'. */
  width?: string;
  /** Hide the column below this breakpoint. */
  hideBelow?: 'sm' | 'md' | 'lg';
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  /** Shown when rows is empty and not loading. Defaults to a plain "Nothing to show yet". */
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
  /** Read out by screen readers. */
  caption?: string;
}

const ALIGN = { left: 'text-left', right: 'text-right num', center: 'text-center' };
const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' };
const cellClass = <T,>(column: Column<T>) => cx(ALIGN[column.align ?? 'left'], column.hideBelow && HIDE[column.hideBelow], column.width);

/** Scrolls sideways inside its own box on narrow screens; the page never does. */
export function DataTable<T>({ columns, rows, rowKey, loading, empty, onRowClick, caption }: DataTableProps<T>) {
  const waiting = loading || rows === undefined;
  if (!waiting && rows.length === 0) return <>{empty ?? <EmptyState title="Nothing to show yet" />}</>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-sm sm:min-w-0">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-line-strong text-xs text-ink-muted">
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cx('h-10 px-4 font-medium whitespace-nowrap', cellClass(column))}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {waiting
            ? Array.from({ length: 5 }, (_, index) => (
                <tr key={index}>
                  {columns.map((column) => (
                    <td key={column.key} className={cx('h-12 px-4 py-2.5', cellClass(column))}><Skeleton className="h-4 w-full max-w-28" /></td>
                  ))}
                </tr>
              ))
            : rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick && (() => onRowClick(row))}
                  onKeyDown={onRowClick && ((event) => event.key === 'Enter' && onRowClick(row))}
                  tabIndex={onRowClick ? 0 : undefined}
                  className={cx('text-ink', onRowClick && 'cursor-pointer transition-colors duration-150 hover:bg-paper focus-visible:bg-paper focus-visible:-outline-offset-2 active:bg-paper-deep')}
                >
                  {columns.map((column) => (
                    <td key={column.key} className={cx('h-12 px-4 py-2.5', cellClass(column))}>{column.cell(row)}</td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}

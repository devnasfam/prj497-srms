type Cell = string | number | null | undefined;

const escape = (value: Cell) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (headers: string[], rows: Cell[][]) =>
  [headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');

export function downloadCsv(filename: string, headers: string[], rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([`﻿${toCsv(headers, rows)}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

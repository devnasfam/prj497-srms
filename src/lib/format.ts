/** Shown wherever a value is absent. A missing mark is never printed as zero. */
export const EMPTY = '–';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const numberFormat = new Intl.NumberFormat('en-GB');

type Maybe<T> = T | null | undefined;
const present = <T>(value: Maybe<T>): value is T => value !== null && value !== undefined;

/** Epoch milliseconds to "5 Nov 2026". */
export const formatDate = (millis: Maybe<number>) => (present(millis) ? dateFormat.format(millis) : EMPTY);
/** Epoch milliseconds to "5 Nov 2026, 14:05". */
export const formatDateTime = (millis: Maybe<number>) => (present(millis) ? dateTimeFormat.format(millis) : EMPTY);
/** A YYYY-MM-DD string to "5 Nov 2026". */
export const formatIsoDate = (iso: Maybe<string>) => (iso ? dateFormat.format(new Date(`${iso}T00:00:00`)) : EMPTY);
/** Whole numbers and counts, with thousands separators. */
export const formatNumber = (value: Maybe<number>) => (present(value) ? numberFormat.format(value) : EMPTY);
/** GPA and CGPA, always two decimal places. */
export const formatGpa = (value: Maybe<number>) => (present(value) ? value.toFixed(2) : EMPTY);
/** A 0 to 100 percentage, e.g. 87.5 to "87.5%". */
export const formatPercent = (value: Maybe<number>, digits = 1) => (present(value) ? `${Number(value.toFixed(digits))}%` : EMPTY);
/** A score or any nullable figure. */
export const formatScore = (value: Maybe<number>) => (present(value) ? String(value) : EMPTY);
/** "Ada Obi" to "AO", for avatars. */
export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('');

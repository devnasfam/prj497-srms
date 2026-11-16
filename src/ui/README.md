# UI kit

Import everything from `@/ui`, except the charts (`ChartCard`, `Bars`, `Lines`, `Donut`), which come from `@/ui/charts` so Recharts loads only on pages that draw one. Colours, fonts, radii and shadows are tokens in `src/index.css`; never write a hex value or a default Tailwind colour (`slate-500` does not exist here).

Token utilities: `bg-paper` (page), `bg-surface` (cards), `bg-paper-deep` (hover, skeleton), `border-line`, `border-line-strong`, `text-ink`, `text-ink-soft`, `text-ink-muted`, `bg-primary`, `text-primary-ink`, `bg-primary-soft`, and for each of `success`, `warning`, `danger`: `text-X`, `bg-X-soft`, `text-X-ink`. Navy: `bg-navy-900`, `text-on-navy`. `font-serif` is the display face (page titles, result sheet). **`num`** gives tabular numerals: use it on every score, count and GPA. `stagger` on a container reveals its direct children in turn (the dashboard `<main>` already has it). Hide chrome when printing with `print:hidden`.

`Tone` = `'neutral' | 'info' | 'success' | 'warning' | 'danger'`.

| Export | Props (`?` optional) | Notes |
|---|---|---|
| `Button` | `variant?: 'primary'\|'secondary'\|'ghost'\|'danger'`, `size?: 'sm'\|'md'\|'lg'`, `loading?`, `leftIcon?: ReactNode`, + all `<button>` props | `type` defaults to `'button'`; pass `type="submit"` in forms. |
| `ButtonLink` | `to`, `variant?`, `size?`, `leftIcon?`, + router `Link` props | A link that looks like a button. |
| `buttonClass(variant?, size?, className?)` | | The same look for an `<a>`. |
| `Field` | `label`, `hint?`, `error?: string`, `optional?`, `className?`, `children` | Wrap ONE `Input`/`Select`/`Textarea`; it wires `id`, `aria-describedby`, `aria-invalid` itself. |
| `Input` | all `<input>` props, `ref?` | Works with `{...register('x')}`. Outside a `Field`, give it `aria-label`. |
| `Textarea` | all `<textarea>` props (`rows` default 4) | |
| `Select` | `options: {value, label}[]`, `placeholder?: string` (adds an empty first option), + `<select>` props | Values are strings. |
| `Card` | `padded?: boolean` (default true), + `<div>` props | Use `padded={false}` around a `DataTable`. |
| `CardHeader` | `title`, `description?`, `action?`, `divided?` | `divided` inside an unpadded card. |
| `PageHeader` | `title`, `description?`, `breadcrumbs?: {label, to?}[]`, `actions?` | First element of every page. |
| `Badge` | `tone?: Tone`, `children` | |
| `StatusBadge` | `status: BatchStatus` | Label and tone from `shared/workflow.ts`. |
| `AccountStatusBadge` | `status: AccountStatus` | |
| `KpiCard` | `label`, `value: ReactNode`, `hint?`, `icon?: LucideIcon`, `tone?: Tone`, `loading?` | Pass the icon component, not an element. |
| `DataTable<T>` | `columns: Column<T>[]`, `rows: T[] \| undefined`, `rowKey: (row) => string`, `loading?`, `empty?: ReactNode`, `onRowClick?`, `caption?` | `rows` undefined or `loading` shows skeleton rows. Scrolls sideways in its own box. |
| `Column<T>` | `key`, `header`, `cell: (row) => ReactNode`, `align?: 'left'\|'right'\|'center'`, `width?: string` (class, e.g. `'w-24'`), `hideBelow?: 'sm'\|'md'\|'lg'` | `align: 'right'` adds tabular numerals. |
| `Tabs<Id>` | `tabs: {id, label, count?}[]`, `value`, `onChange`, `label` | The strip only; render the panel yourself. |
| `useTabParam(ids, param?)` | returns `[value, setValue]` | Keeps the tab in `?tab=`. First id is the default. |
| `Modal` | `open`, `onClose`, `title`, `description?`, `children?`, `footer?`, `size?: 'sm'\|'md'\|'lg'` | Native dialog: focus trap, Esc, focus return; bottom sheet on phones. Children mount only while open. Toasts sit behind an open modal, so show errors inside it with `Alert`. |
| `ConfirmDialog` | `open`, `onClose`, `title`, `body?`, `confirmLabel?`, `tone?: 'primary'\|'danger'`, `reason?: {label, required?, minLength?}`, `onConfirm: (reason: string) => Promise<unknown> \| void` | Closes when `onConfirm` resolves; if it throws, shows the message and stays open. Use `useAction(...).call` here, not `run`. |
| `EmptyState` | `icon?: LucideIcon`, `title`, `body?`, `action?` | |
| `Skeleton` | `className?` | Size with classes: `h-4 w-32`. |
| `Spinner`, `PageSpinner` | `className?`, `label?` / none | |
| `Alert` | `tone?: Tone`, `title?`, `children?`, `action?`, `className?` | Inline banner. |
| `DemoBanner` | none | The shell shows it when `settings.isDemo`; pages do not need it. |
| `ToastProvider` | `children` | Already mounted in `App.tsx`. |
| `useToast()` | returns `{ success(msg), error(msg), info(msg) }` | |
| `ChartCard` | `title`, `description?`, `action?`, `loading?`, `empty?: boolean`, `emptyTitle?`, `emptyBody?`, `children` | Wrap a chart; `empty` shows the empty state instead. |
| `Bars`, `Lines` | `data: Record<string, string\|number\|null>[]`, `xKey`, `series: {key, label, color?}[]`, `label` (for screen readers), `height?` (260), `domain?: [min, max]` | Theme colours applied in series order. |
| `Donut` | `data: {name, value, color?}[]`, `label`, `height?` | |
| `cx(...classes)` | | Joins class names, skips falsy. |

Not built (cut from scope): Pagination, SearchInput, IconButton, Checkbox, DescriptionList, FilterBar, Stat, csv helpers. Use a plain `<input type="checkbox">` with a `<label>`, and `listDocs`' `nextCursor` with two `Button`s for paging.

## Data and auth (not in `@/ui`)

```ts
import { getDocById, listDocs, countDocs, useAsync, useAction } from '@/lib/data';
import { where, orderBy } from 'firebase/firestore';
import { COLLECTIONS, type StudentDoc } from '@shared/models';

const students = useAsync(`students:${dept}`, () =>
  listDocs<StudentDoc>(COLLECTIONS.students, [where('departmentId', '==', dept), orderBy('nameLower')], { pageSize: 25 }));
// students.data?.items, students.data?.nextCursor, students.loading, students.error, students.reload()
// A null key means "not ready": nothing runs.

const publish = useAction('results.publish', { successMessage: 'Results published.' });
await publish.run({ offeringId });   // never throws; toasts the error; resolves null on failure
await publish.call({ offeringId });  // throws ApiError (code, message, details); no error toast
publish.pending
```

- `useProfile()` / `useAuth()` from `@/auth/context`; `useInstitution()` from `@/shell/institution` gives `{ settings, semester, loading, reload }`.
- `@/lib/format`: `formatDate`, `formatDateTime` (epoch ms), `formatIsoDate`, `formatNumber`, `formatGpa` (2dp), `formatPercent`, `formatScore`, `initials`, `EMPTY`.

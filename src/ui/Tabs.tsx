import { cx } from './cx';

export interface TabItem<Id extends string> {
  id: Id;
  label: string;
  /** A small figure after the label, e.g. items waiting. */
  count?: number;
}

export interface TabsProps<Id extends string> {
  tabs: readonly TabItem<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  /** Names the tab list for screen readers. */
  label: string;
}

/** The tab strip only: render the selected panel yourself. Pair with useTabParam for URL state. */
export function Tabs<Id extends string>({ tabs, value, onChange, label }: TabsProps<Id>) {
  return (
    <div role="tablist" aria-label={label} className="mb-5 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]">
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={cx(
              '-mb-px flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors',
              selected ? 'border-primary text-ink' : 'border-transparent text-ink-muted hover:border-line-strong hover:text-ink active:text-ink',
            )}
          >
            {tab.label}
            {tab.count !== undefined && <span className="num rounded-sm bg-neutral-soft px-1.5 text-xs leading-5 text-ink-soft">{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

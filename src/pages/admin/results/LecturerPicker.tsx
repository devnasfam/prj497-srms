import type { UserDoc } from '@shared/models';
import { Skeleton } from '@/ui';

export const MAX_LECTURERS = 5;

/** A checkbox list of lecturers (one to five may be chosen). */
export function LecturerPicker({ lecturers, value, onChange }: { lecturers: UserDoc[] | undefined; value: string[]; onChange: (uids: string[]) => void }) {
  if (!lecturers) return <Skeleton className="h-24 w-full" />;
  if (lecturers.length === 0) return <p className="text-sm text-ink-muted">No active lecturers yet. Add one under Staff first.</p>;
  const toggle = (uid: string) => onChange(value.includes(uid) ? value.filter((v) => v !== uid) : [...value, uid]);
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-ink">
        Lecturers <span className="num font-normal text-ink-muted">({value.length} of {MAX_LECTURERS} chosen)</span>
      </legend>
      <div className="max-h-48 overflow-y-auto rounded-md border border-line">
        {lecturers.map((lecturer) => (
          <label key={lecturer.uid} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line px-3 py-2 text-sm last:border-b-0 hover:bg-paper-deep">
            <input
              type="checkbox"
              checked={value.includes(lecturer.uid)}
              disabled={!value.includes(lecturer.uid) && value.length >= MAX_LECTURERS}
              onChange={() => toggle(lecturer.uid)}
            />
            <span className="min-w-0 flex-1 truncate text-ink">{lecturer.fullName}</span>
            <span className="num text-xs text-ink-muted">{lecturer.staffNo ?? ''}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

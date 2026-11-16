import { Plus, Trash2 } from 'lucide-react';
import { Button, Input } from '@/ui';

/** A grade band as typed: strings until the form is checked. */
export interface BandDraft {
  min: string;
  max: string;
  grade: string;
  point: string;
}
const FIELDS = [
  { key: 'grade', label: 'Grade', type: 'text' },
  { key: 'min', label: 'From', type: 'number' },
  { key: 'max', label: 'To', type: 'number' },
  { key: 'point', label: 'Point', type: 'number' },
] as const;

export function GradingEditor({ bands, onChange }: { bands: BandDraft[]; onChange: (bands: BandDraft[]) => void }) {
  const setCell = (index: number, key: keyof BandDraft, value: string) => onChange(bands.map((band, i) => (i === index ? { ...band, [key]: value } : band)));
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full max-w-xl min-w-[22rem] text-sm">
          <thead>
            <tr className="text-left text-sm text-ink-muted">
              {FIELDS.map((field) => <th key={field.key} scope="col" className="pr-2 pb-2 font-medium">{field.label}</th>)}
              <th scope="col" className="pb-2"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {bands.map((band, index) => (
              // Rows have no stable id; the index is safe because rows are only edited in place or removed.
              <tr key={index}>
                {FIELDS.map((field) => (
                  <td key={field.key} className="pr-2 pb-2">
                    <Input
                      aria-label={`${field.label}, row ${index + 1}`}
                      type={field.type}
                      step={field.key === 'point' ? 'any' : undefined}
                      maxLength={field.key === 'grade' ? 4 : undefined}
                      value={band[field.key]}
                      onChange={(event) => setCell(index, field.key, event.target.value)}
                      className="num min-w-14"
                    />
                  </td>
                ))}
                <td className="pb-2">
                  <Button variant="ghost" size="sm" className="size-11" aria-label={`Remove row ${index + 1}`} disabled={bands.length === 1} onClick={() => onChange(bands.filter((_, i) => i !== index))}>
                    <Trash2 aria-hidden className="size-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button variant="secondary" size="sm" disabled={bands.length >= 12} leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => onChange([...bands, { min: '', max: '', grade: '', point: '' }])}>
        Add grade
      </Button>
    </div>
  );
}

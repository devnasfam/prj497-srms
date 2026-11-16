import { useState, type FormEvent } from 'react';
import { DEMO_ASSESSMENT_POLICY, DEMO_GRADING_SCHEME, validateAssessmentPolicy, validateGradingScheme } from '@shared/grading';
import type { InstitutionSettings } from '@shared/models';
import { useAction } from '@/lib/data';
import { formatDateTime } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, Button, Card, CardHeader, ConfirmDialog, Field, Input, PageHeader, Select, Skeleton } from '@/ui';
import { GradingEditor, type BandDraft } from './people/GradingEditor';

const STRUCTURES = [{ value: 'tertiary', label: 'Tertiary (credit units and GPA)' }, { value: 'school', label: 'School (percentages only)' }];
const REPEAT_POLICIES = [{ value: 'all_attempts', label: 'Every attempt counts towards CGPA' }, { value: 'best_attempt', label: 'Only the best attempt counts' }];
/** An empty box is not a number: it must fail validation, not become zero. */
const toNumber = (value: string) => (value.trim() === '' ? Number.NaN : Number(value));

function SettingsForm({ settings, onSaved }: { settings: InstitutionSettings | null; onSaved: () => void }) {
  const update = useAction('settings.update', { successMessage: 'Settings saved.' });
  const policy = settings?.assessmentPolicy ?? DEMO_ASSESSMENT_POLICY;
  const scheme = settings?.gradingScheme ?? DEMO_GRADING_SCHEME;
  const [form, setForm] = useState({
    name: settings?.name ?? '', abbreviation: settings?.abbreviation ?? '', isDemo: settings?.isDemo ?? true,
    structure: settings?.structure ?? 'tertiary', repeatPolicy: settings?.repeatPolicy ?? 'all_attempts',
    caMax: String(policy.caMax), examMax: String(policy.examMax),
    schemeName: scheme.name, passMark: String(scheme.passMark), gpaEnabled: scheme.gpaEnabled,
  });
  const [bands, setBands] = useState<BandDraft[]>(() => scheme.bands.map((band) => ({ min: String(band.min), max: String(band.max), grade: band.grade, point: String(band.point) })));
  const [confirming, setConfirming] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const assessmentPolicy = { caMax: toNumber(form.caMax), examMax: toNumber(form.examMax) };
  const gradingScheme = {
    name: form.schemeName, passMark: toNumber(form.passMark), gpaEnabled: form.gpaEnabled,
    bands: bands.map((band) => ({ min: toNumber(band.min), max: toNumber(band.max), grade: band.grade.trim(), point: toNumber(band.point) })),
  };
  const policyErrors = validateAssessmentPolicy({ version: policy.version, ...assessmentPolicy });
  const schemeErrors = validateGradingScheme({ version: scheme.version, ...gradingScheme });
  const valid = policyErrors.length === 0 && schemeErrors.length === 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) setConfirming(true);
  };
  const save = async () => {
    await update.call({
      name: form.name, abbreviation: form.abbreviation, isDemo: form.isDemo,
      structure: form.structure as InstitutionSettings['structure'], repeatPolicy: form.repeatPolicy as InstitutionSettings['repeatPolicy'],
      assessmentPolicy, gradingScheme,
    });
    onSaved();
  };

  return (
    <form onSubmit={submit} className="grid gap-5">
      <Card>
        <CardHeader title="Institution" description={settings ? `Last saved ${formatDateTime(settings.updatedAt)}` : 'Not saved yet.'} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input required value={form.name} onChange={(event) => set({ name: event.target.value })} /></Field>
          <Field label="Abbreviation"><Input required maxLength={20} value={form.abbreviation} onChange={(event) => set({ abbreviation: event.target.value })} /></Field>
          <Field label="Structure"><Select value={form.structure} onChange={(event) => set({ structure: event.target.value as InstitutionSettings['structure'] })} options={STRUCTURES} /></Field>
          <Field label="Repeated courses"><Select value={form.repeatPolicy} onChange={(event) => set({ repeatPolicy: event.target.value as InstitutionSettings['repeatPolicy'] })} options={REPEAT_POLICIES} /></Field>
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" className="mt-0.5" checked={form.isDemo} onChange={(event) => set({ isDemo: event.target.checked })} />
          <span>Demonstration values <span className="block text-ink-muted">Leave this on until the policies below are the institution's verified ones. A banner says so on every page.</span></span>
        </label>
      </Card>

      <Card>
        <CardHeader title="Assessment" description="The two maximum marks must add up to 100." />
        <div className="grid max-w-md grid-cols-2 gap-4">
          <Field label="CA maximum"><Input required type="number" min={0} max={100} value={form.caMax} onChange={(event) => set({ caMax: event.target.value })} className="num" /></Field>
          <Field label="Exam maximum"><Input required type="number" min={0} max={100} value={form.examMax} onChange={(event) => set({ examMax: event.target.value })} className="num" /></Field>
        </div>
        {policyErrors.length > 0 && <Alert tone="danger" className="mt-4">{policyErrors.join(' ')}</Alert>}
      </Card>

      <Card>
        <CardHeader title="Grading scheme" description="The grades must cover every mark from 0 to 100 exactly once." />
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <Field label="Scheme name"><Input required value={form.schemeName} onChange={(event) => set({ schemeName: event.target.value })} /></Field>
          <Field label="Pass mark"><Input required type="number" min={0} max={100} value={form.passMark} onChange={(event) => set({ passMark: event.target.value })} className="num" /></Field>
        </div>
        <GradingEditor bands={bands} onChange={setBands} />
        <label className="mt-4 flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={form.gpaEnabled} onChange={(event) => set({ gpaEnabled: event.target.checked })} /> Calculate GPA and CGPA from grade points
        </label>
        {schemeErrors.length > 0 && (
          <Alert tone="danger" className="mt-4" title="Fix the grading scheme">
            <ul className="list-disc pl-5">{schemeErrors.map((message) => <li key={message}>{message}</li>)}</ul>
          </Alert>
        )}
      </Card>

      <Alert tone="info">Course offerings that already exist keep the assessment and grading policy they were created with. Changes apply to offerings created from now on.</Alert>
      <div className="flex justify-end"><Button type="submit" disabled={!valid}>Save settings</Button></div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Save these settings?"
        body="New course offerings will use this assessment and grading policy. Existing offerings are not changed."
        confirmLabel="Save"
        onConfirm={save}
      />
    </form>
  );
}

export default function Settings() {
  const { settings, reload } = useInstitution();
  return (
    <>
      <PageHeader title="Settings" description="Institution details, assessment and grading policy." />
      {settings === undefined
        ? <Card><Skeleton className="h-40 w-full" /></Card>
        : <SettingsForm key={settings?.updatedAt ?? 'new'} settings={settings} onSaved={reload} />}
    </>
  );
}

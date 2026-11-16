import { useState, type FormEvent, type ReactNode } from 'react';
import { DEMO_ASSESSMENT_POLICY, DEMO_GRADING_SCHEME, validateAssessmentPolicy, validateGradingScheme } from '@shared/grading';
import type { InstitutionSettings } from '@shared/models';
import { useAction } from '@/lib/data';
import { formatDateTime } from '@/lib/format';
import { useInstitution } from '@/shell/institution';
import { Alert, Button, Card, ConfirmDialog, Field, Input, PageHeader, Select, Skeleton } from '@/ui';
import { GradingEditor, type BandDraft } from './people/GradingEditor';

const STRUCTURES = [{ value: 'tertiary', label: 'Tertiary (credit units and GPA)' }, { value: 'school', label: 'School (percentages only)' }];
const REPEAT_POLICIES = [{ value: 'all_attempts', label: 'Every attempt counts towards CGPA' }, { value: 'best_attempt', label: 'Only the best attempt counts' }];
/** An empty box is not a number: it must fail validation, not become zero. */
const toNumber = (value: string) => (value.trim() === '' ? Number.NaN : Number(value));

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-b border-line px-5 py-6 last:border-b-0 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function SettingsForm({ settings, onSaved }: { settings: InstitutionSettings | null; onSaved: () => void }) {
  const update = useAction('settings.update', { successMessage: 'Settings saved.' });
  const policy = settings?.assessmentPolicy ?? DEMO_ASSESSMENT_POLICY;
  const scheme = settings?.gradingScheme ?? DEMO_GRADING_SCHEME;
  const [form, setForm] = useState({
    name: settings?.name ?? '', abbreviation: settings?.abbreviation ?? '', logoUrl: settings?.logoUrl ?? '', isDemo: settings?.isDemo ?? true,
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
  const logoUrl = form.logoUrl.trim();
  const logoError = logoUrl && !/^https:\/\/\S+\.\S+/.test(logoUrl) ? 'Enter a full address that starts with https://' : undefined;
  const valid = policyErrors.length === 0 && schemeErrors.length === 0 && !logoError;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) setConfirming(true);
  };
  const save = async () => {
    await update.call({
      name: form.name, abbreviation: form.abbreviation, logoUrl: logoUrl || null, isDemo: form.isDemo,
      structure: form.structure as InstitutionSettings['structure'], repeatPolicy: form.repeatPolicy as InstitutionSettings['repeatPolicy'],
      assessmentPolicy, gradingScheme,
    });
    onSaved();
  };

  return (
    <form onSubmit={submit}>
      <Card padded={false}>
        <Section title="Institution" description="The name shown in the header, on sign-in and on printed result sheets.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name"><Input required value={form.name} onChange={(event) => set({ name: event.target.value })} /></Field>
            <Field label="Abbreviation"><Input required maxLength={20} value={form.abbreviation} onChange={(event) => set({ abbreviation: event.target.value })} /></Field>
            <Field label="Logo URL (https)" optional hint="A square image works best. Leave empty to show the abbreviation." error={logoError} className="sm:col-span-2">
              <Input type="url" inputMode="url" maxLength={500} placeholder="https://" value={form.logoUrl} onChange={(event) => set({ logoUrl: event.target.value })} />
            </Field>
            <Field label="Structure"><Select value={form.structure} onChange={(event) => set({ structure: event.target.value as InstitutionSettings['structure'] })} options={STRUCTURES} /></Field>
            <Field label="Repeated courses"><Select value={form.repeatPolicy} onChange={(event) => set({ repeatPolicy: event.target.value as InstitutionSettings['repeatPolicy'] })} options={REPEAT_POLICIES} /></Field>
          </div>
          <label className="mt-5 flex min-h-11 cursor-pointer items-start gap-3 text-sm text-ink">
            <input type="checkbox" className="mt-0.5 size-4 accent-primary" checked={form.isDemo} onChange={(event) => set({ isDemo: event.target.checked })} />
            <span><span className="font-medium">Demonstration values</span> <span className="block text-ink-muted">Leave this on until the policies below are the institution's verified ones. A banner says so on every page.</span></span>
          </label>
        </Section>

        <Section title="Assessment" description="The two maximum marks must add up to 100.">
          <div className="grid max-w-sm grid-cols-2 gap-4">
            <Field label="CA maximum"><Input required type="number" min={0} max={100} value={form.caMax} onChange={(event) => set({ caMax: event.target.value })} className="num" /></Field>
            <Field label="Exam maximum"><Input required type="number" min={0} max={100} value={form.examMax} onChange={(event) => set({ examMax: event.target.value })} className="num" /></Field>
          </div>
          {policyErrors.length > 0 && <Alert tone="danger" className="mt-4">{policyErrors.join(' ')}</Alert>}
        </Section>

        <Section title="Grading scheme" description="The grades must cover every mark from 0 to 100 exactly once. Offerings that already exist keep the policy they were created with.">
          <div className="mb-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
            <Field label="Scheme name"><Input required value={form.schemeName} onChange={(event) => set({ schemeName: event.target.value })} /></Field>
            <Field label="Pass mark"><Input required type="number" min={0} max={100} value={form.passMark} onChange={(event) => set({ passMark: event.target.value })} className="num" /></Field>
          </div>
          <GradingEditor bands={bands} onChange={setBands} />
          <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
            <input type="checkbox" className="size-4 accent-primary" checked={form.gpaEnabled} onChange={(event) => set({ gpaEnabled: event.target.checked })} /> Calculate GPA and CGPA from grade points
          </label>
          {schemeErrors.length > 0 && (
            <Alert tone="danger" className="mt-4" title="Fix the grading scheme">
              <ul className="list-disc pl-5">{schemeErrors.map((message) => <li key={message}>{message}</li>)}</ul>
            </Alert>
          )}
        </Section>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper/95 px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 backdrop-blur-sm">
        <p className="text-sm text-ink-muted">
          {valid ? (settings ? <>Last saved <span className="num">{formatDateTime(settings.updatedAt)}</span></> : 'Not saved yet.') : 'Fix the highlighted problems to save.'}
        </p>
        <Button type="submit" disabled={!valid}>Save settings</Button>
      </div>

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

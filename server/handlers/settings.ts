import { validateAssessmentPolicy, validateGradingScheme } from '../../shared/grading';
import { SETTINGS_DOC, type InstitutionSettings } from '../../shared/models';
import { db } from '../admin';
import { changes } from '../audit';
import { invalid } from '../errors';
import { load, ref } from '../store';
import type { Handlers } from '../types';

/** A version moves on only when the content behind it changed. */
function nextVersion<T extends { version: number }>(current: T | undefined, content: Omit<T, 'version'>): number {
  if (!current) return 1;
  const { version, ...currentContent } = current;
  return JSON.stringify(currentContent) === JSON.stringify({ ...currentContent, ...content }) ? version : version + 1;
}

export const settings: Handlers<'settings.update'> = {
  'settings.update': async ({ assessmentPolicy, gradingScheme, ...general }, ctx) => {
    const errors = [...validateAssessmentPolicy({ version: 0, ...assessmentPolicy }), ...validateGradingScheme({ version: 0, ...gradingScheme })];
    if (errors.length) throw invalid('The grading settings are not valid.', errors);

    const { existing, saved } = await db().runTransaction(async (tx) => {
      const existing = await load('settings', SETTINGS_DOC, tx);
      // Offerings keep the snapshots they were created with; nothing here rewrites them.
      const saved: InstitutionSettings = {
        ...general,
        logoUrl: general.logoUrl ?? null,
        currentSessionId: existing?.currentSessionId ?? null,
        currentSemesterId: existing?.currentSemesterId ?? null,
        assessmentPolicy: { version: nextVersion(existing?.assessmentPolicy, assessmentPolicy), ...assessmentPolicy },
        gradingScheme: { version: nextVersion(existing?.gradingScheme, gradingScheme), ...gradingScheme },
        updatedAt: ctx.now,
      };
      tx.set(ref('settings', SETTINGS_DOC), saved);
      return { existing, saved };
    });
    return { data: {}, audit: { targetType: 'settings', targetId: SETTINGS_DOC, summary: 'Updated the institution settings.', ...(existing ? changes(existing, saved) : {}) } };
  },
};

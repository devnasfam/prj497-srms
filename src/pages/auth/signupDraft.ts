/** What the sign-up form hands to onboarding. Kept for the tab only; never a password. */
const DRAFT = 'srms.signup.draft';
const SENT = 'srms.signup.verifySentAt';

export interface SignupDraft {
  fullName: string;
  regNo: string;
}

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // Storage is a convenience here: without it the fields are simply not prefilled.
  }
}

export function loadDraft(): SignupDraft | null {
  try {
    const value = JSON.parse(read(DRAFT) ?? 'null') as Partial<SignupDraft> | null;
    return value && typeof value.fullName === 'string' && typeof value.regNo === 'string' ? { fullName: value.fullName, regNo: value.regNo } : null;
  } catch {
    return null;
  }
}
export const saveDraft = (draft: SignupDraft) => write(DRAFT, JSON.stringify(draft));

/** Epoch ms of the last verification email that Firebase accepted, or null. */
export const verificationSentAt = (): number | null => Number(read(SENT)) || null;
export const markVerificationSent = () => write(SENT, String(Date.now()));

export function clearSignupState(): void {
  write(DRAFT, null);
  write(SENT, null);
}

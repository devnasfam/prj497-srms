// Student self-registration in a real browser, against the running app and emulators:
// sign up -> verify email (through the Auth emulator) -> submit -> pending -> admin approves -> student dashboard.
// Usage: node tests/e2e/signup-flow.mjs   (BASE_URL, DEMO_PASSWORD or ~/.config/prj497/demo-password.env)
import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';

const BASE = process.env.BASE_URL ?? 'http://localhost:5180';
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
const adminPassword = process.env.DEMO_PASSWORD ?? readFileSync(`${homedir()}/.config/prj497/demo-password.env`, 'utf8').match(/DEMO_PASSWORD=(.*)/)[1].trim();
const stamp = Date.now();
const email = `signup${stamp}@demo.srms.example`;
const regNo = `DA/E2E/${String(stamp).slice(-6)}`;
const password = `e2e-${stamp}-pw`;
const shots = '/tmp/prj497-shots';
mkdirSync(shots, { recursive: true });

const expect = (ok, what) => {
  if (!ok) throw new Error(`FAILED: ${what}`);
  console.log(`ok: ${what}`);
};

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('pageerror', (e) => console.log(`pageerror: ${e.message.slice(0, 300)}`));

  await page.goto(`${BASE}/get-started`);
  await page.getByRole('link', { name: /Create student account/ }).click();
  await page.getByLabel('Full name').fill('Eze Endtoend');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Registration number').fill(regNo);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await page.waitForURL('**/onboarding');
  await page.getByRole('heading', { name: 'Verify your email' }).waitFor();
  await page.getByText(/^Sent\./).waitFor({ timeout: 10_000 });
  expect(await page.getByRole('button', { name: /Resend available in/ }).isDisabled(), 'the verification email was sent and resend is cooling down');
  await page.waitForTimeout(800); // let the entrance animation finish
  await page.screenshot({ path: `${shots}/onboarding-verify-390.png`, fullPage: true });

  await page.getByRole('button', { name: 'I have verified' }).click();
  await page.getByText('This address is not verified yet.').waitFor();
  expect(true, 'an unverified address is not let through');

  // What the link in the email does, done through the emulator.
  const { oobCodes } = await (await fetch(`http://${AUTH}/emulator/v1/projects/demo-prj497/oobCodes`)).json();
  const code = oobCodes.filter((entry) => entry.email === email && entry.requestType === 'VERIFY_EMAIL').at(-1);
  expect(Boolean(code), 'the emulator holds a verification code for the new address');
  expect(new URL(code.oobLink).searchParams.get('continueUrl') === `${BASE}/onboarding`, 'the email returns the student to /onboarding');
  await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:update?key=demo`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oobCode: code.oobCode }),
  });

  await page.getByRole('button', { name: 'I have verified' }).click();
  await page.getByRole('heading', { name: 'Confirm your details' }).waitFor();
  expect((await page.getByLabel('Full name').inputValue()) === 'Eze Endtoend' && (await page.getByLabel('Registration number').inputValue()) === regNo, 'name and registration number are prefilled');
  await page.screenshot({ path: `${shots}/onboarding-confirm-390.png`, fullPage: true });
  await page.getByRole('button', { name: 'Send for confirmation' }).click();
  await page.getByRole('heading', { name: 'Waiting for confirmation' }).waitFor();
  await page.screenshot({ path: `${shots}/onboarding-pending-390.png`, fullPage: true });
  expect(true, 'the request is pending');

  await page.goto(`${BASE}/student`);
  await page.waitForURL('**/onboarding');
  expect(true, 'an account with no record is sent to /onboarding, not into the portal');

  const admin = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await admin.goto(`${BASE}/sign-in`);
  await admin.fill('input[type="email"]', 'admin@demo.srms.example');
  await admin.fill('input[type="password"]', adminPassword);
  await admin.click('button[type="submit"]');
  await admin.waitForURL('**/admin');
  await admin.goto(`${BASE}/admin/signups`);
  const row = admin.getByRole('row').filter({ hasText: regNo });
  await row.getByRole('button', { name: 'Approve' }).click();
  const dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Department').selectOption({ index: 1 });
  await dialog.getByLabel('Programme').selectOption({ index: 1 });
  const level = dialog.getByLabel('Level');
  if ((await level.evaluate((el) => el.tagName)) === 'SELECT') await level.selectOption({ index: 1 });
  else await level.fill('100');
  await admin.screenshot({ path: `${shots}/admin-signups-approve-1440.png` });
  await dialog.getByRole('button', { name: 'Approve and create record' }).click();
  await row.waitFor({ state: 'detached' });
  expect(true, 'the administrator approved the request');

  await page.waitForURL('**/student', { timeout: 30_000 });
  expect(true, 'the approved student lands on the student dashboard');
  await page.screenshot({ path: `${shots}/onboarding-approved-student-390.png` });
  console.log(`screenshots in ${shots}`);
} finally {
  await browser.close();
}

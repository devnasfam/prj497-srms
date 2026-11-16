// Signs in as each demo role and opens every page, reporting console and page errors.
// Usage: BASE_URL=https://... DEMO_PASSWORD=... node tests/e2e/smoke.mjs
import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const PASSWORD = process.env.DEMO_PASSWORD;
if (!PASSWORD) throw new Error('Set DEMO_PASSWORD.');

const ROLES = {
  admin: ['/admin', '/admin/students', '/admin/staff', '/admin/academic', '/admin/offerings', '/admin/results', '/admin/analytics', '/admin/reports', '/admin/settings', '/admin/audit', '/account'],
  lecturer: ['/lecturer', '/lecturer/courses', '/lecturer/submissions', '/lecturer/corrections', '/lecturer/analytics'],
  officer: ['/officer', '/officer/reviews', '/officer/corrections', '/officer/analytics', '/officer/reports'],
  student: ['/student', '/student/courses', '/student/results', '/student/performance', '/student/history'],
};

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
let failures = 0;
const shot = (page, name) => page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: true });

{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await shot(page, 'landing');
  await page.goto(`${BASE}/sign-in`, { waitUntil: 'load' });
  await shot(page, 'sign-in');
  await page.goto(`${BASE}/admin`, { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  const guarded = page.url().includes('/sign-in');
  console.log(`${guarded ? 'ok  ' : 'FAIL'} signed-out visit to /admin redirects to sign-in`);
  if (!guarded) failures += 1;
  await page.close();
}

for (const [role, paths] of Object.entries(ROLES)) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));

  await page.goto(`${BASE}/sign-in`, { waitUntil: 'load' });
  await page.fill('input[type="email"]', `${role}@demo.srms.example`);
  await page.fill('input[name="password"], input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 20000 }).catch(() => {});
  const landed = new URL(page.url()).pathname;
  const home = paths[0];
  console.log(`${landed === home ? 'ok  ' : 'FAIL'} ${role} lands on ${landed}`);
  if (landed !== home) failures += 1;

  for (const path of paths) {
    errors.length = 0;
    await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
    await page.waitForTimeout(3500);
    const body = await page.locator('main').innerText().catch(() => '');
    const denied = /permission|insufficient|requires an index|something went wrong/i.test(body);
    const bad = errors.length > 0 || denied || body.trim().length < 20;
    if (bad) failures += 1;
    console.log(`${bad ? 'FAIL' : 'ok  '} ${role} ${path}${denied ? '  [error text on page]' : ''}`);
    for (const e of errors) console.log(`       ${e}`);
    await shot(page, `${role}${path.replace(/\//g, '-')}`);
  }

  // A role must not reach another role's area.
  const foreign = role === 'admin' ? '/student' : '/admin';
  await page.goto(`${BASE}${foreign}`, { waitUntil: 'load' });
  await page.waitForURL((u) => !u.pathname.startsWith(foreign), { timeout: 10000 }).catch(() => {});
  const blocked = !new URL(page.url()).pathname.startsWith(foreign) || /unauthori|not allowed|access/i.test(await page.locator('body').innerText());
  console.log(`${blocked ? 'ok  ' : 'FAIL'} ${role} is kept out of ${foreign}`);
  if (!blocked) failures += 1;
  await context.close();
}

await browser.close();
console.log(failures ? `\n${failures} failure(s)` : '\nAll pages opened without errors.');
process.exit(failures ? 1 : 0);

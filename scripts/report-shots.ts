// Captures the six report screenshots at 2x resolution from the locally running app.
// Usage: npx tsx scripts/report-shots.ts <output folder>
import { mkdirSync } from 'node:fs';
import { chromium, type Browser } from '@playwright/test';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
const BASE = process.env.BASE_URL ?? 'http://localhost:5180';
const PASSWORD = process.env.DEMO_PASSWORD ?? '123456';
const out = process.argv[2] ?? 'docs/screenshots/report';
mkdirSync(out, { recursive: true });

initializeApp({ projectId: 'demo-prj497' });
const db = getFirestore();
const uidOf = async (name: string) => (await getAuth().getUserByEmail(`${name}@demo.srms.example`)).uid;
const lecturer = await uidOf('lecturer');
const offerings = (await db.collection('offerings').where('lecturerUids', 'array-contains', lecturer).get()).docs.map((d) => d.data());
const draft = offerings.find((o) => o.status === 'draft') ?? offerings.find((o) => o.status === 'returned');
const student = await uidOf('student');
const summaries = (await db.collection('summaries').where('studentUid', '==', student).get()).docs.map((d) => d.data());
const fullest = summaries.sort((a, b) => b.courses - a.courses || b.semesterOrder - a.semesterOrder)[0];
console.log(`result entry: ${draft?.id} (${draft?.status}); result sheet: ${fullest?.semesterId} (${fullest?.courses} courses)`);

async function capture(browser: Browser, role: string | null, pages: [string, string][]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(`pageerror: ${e.message.slice(0, 200)}`));
  if (role) {
    await page.goto(`${BASE}/sign-in`, { waitUntil: 'load' });
    await page.fill('input[type="email"]', `${role}@demo.srms.example`);
    await page.fill('input[type="password"]', PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 20000 });
  }
  for (const [path, name] of pages) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
    await page.waitForTimeout(3500);
    await page.evaluate('document.fonts.ready');
    // One laptop screen (1440 x 900 at 2x), exactly as a user sees it without scrolling.
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`${out}/${name}.png`);
  }
  await context.close();
}

const browser = await chromium.launch({ channel: 'chrome' });
await capture(browser, null, [['/sign-in', '1-login-page']]);
await capture(browser, 'admin', [['/admin', '2-admin-dashboard']]);
await capture(browser, 'lecturer', [['/lecturer', '3-lecturer-dashboard'], [`/lecturer/courses/${draft?.id}`, '4-result-entry-page']]);
await capture(browser, 'student', [['/student', '5-student-dashboard'], [`/student/results/${fullest?.semesterId}`, '6-result-view-page']]);
await browser.close();
process.exit(0);

// Captures one page of the locally running app. Usage: node scripts/shot.mjs <role|none> <path> [width]
// Reads the demo password from DEMO_PASSWORD or ~/.config/prj497/demo-password.env.
import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';

const [role = 'none', path = '/', width = '1440'] = process.argv.slice(2);
const BASE = process.env.BASE_URL ?? 'http://localhost:5180';
let password = process.env.DEMO_PASSWORD;
if (!password && role !== 'none') {
  password = readFileSync(`${homedir()}/.config/prj497/demo-password.env`, 'utf8').match(/DEMO_PASSWORD=(.*)/)[1].trim();
}
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(width) < 600 ? 844 : 900 } });
page.on('pageerror', (e) => console.log(`pageerror: ${e.message.slice(0, 300)}`));
page.on('console', (m) => m.type() === 'error' && console.log(`console error: ${m.text().slice(0, 300)}`));
if (role !== 'none') {
  await page.goto(`${BASE}/sign-in`, { waitUntil: 'load' });
  await page.fill('input[type="email"]', `${role}@demo.srms.example`);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 20000 });
}
await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
await page.waitForTimeout(3000);
mkdirSync('/tmp/prj497-shots', { recursive: true });
const file = `/tmp/prj497-shots/${role}${path.replace(/[^a-z0-9]+/gi, '-')}-${width}.png`;
await page.screenshot({ path: file, fullPage: true });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
console.log(file + (overflow ? '  [WARNING: page overflows horizontally]' : ''));
await browser.close();

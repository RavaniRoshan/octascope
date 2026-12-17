#!/usr/bin/env node
// Visual verification (plan.md §4.7): screenshot each section wrapper at
// 1440px and at 991/768/480px responsive widths into verify/out/, and report
// console errors + failed requests. Compare against the captured
// NN-section-original.png files manually (side by side).
//
// Requires playwright-core (devDependency) plus a Chrome/Chromium binary:
// set CHROME_PATH, or a system Chrome/Edge is auto-detected. The dev server
// must be running (SITE_URL env, default http://localhost:5173/).
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const SITE = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(SITE, 'verify/out');
const BASE_URL = process.env.SITE_URL || 'http://localhost:5173/';
const WIDTHS = [1440, 991, 768, 480];
const FOLDERS = [
  'benchmark-report',
  'main-navigation',
  'gtm-platform',
  'gtm-ai-playbook-use-cases',
  'customer-testimonial',
  'platform-architecture',
  'gtm-ai-strategy-resources',
  'demo-call-to-action',
  'footer',
];

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) || null;
}

mkdirSync(OUT, { recursive: true });
const chrome = findChrome();
console.log(`verify-sections: base=${BASE_URL} chrome=${chrome || '(playwright default)'}`);
const browser = await chromium.launch(chrome ? { executablePath: chrome } : {}).catch((err) => {
  console.error(
    `verify-sections: could not launch Chromium (${err.message}). ` +
      'Install Chrome or set CHROME_PATH to a chrome.exe/msedge.exe binary.'
  );
  process.exit(2);
});

const consoleErrors = [];
const failedRequests = [];
let shots = 0;

for (const width of WIDTHS) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[${width}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(`[${width}] pageerror: ${err.message}`));
  page.on('requestfailed', (req) => failedRequests.push(`[${width}] ${req.method()} ${req.url()} (${req.failure()?.errorText || 'failed'})`));

  await page.goto(BASE_URL, { waitUntil: 'load', timeout: 60_000 });
  // Captured originals are full-viewport-width; hide the scrollbar so our
  // screenshots line up pixel-for-pixel with them.
  await page.addStyleTag({ content: 'html { scrollbar-width: none; } ::-webkit-scrollbar { display: none; }' });
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  // Scroll through the page so IntersectionObserver reveals (07) fire and
  // any lazy layout settles before element screenshots.
  await page.evaluate(async () => {
    const step = Math.floor(window.innerHeight / 2);
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);

  for (const folder of FOLDERS) {
    const locator = page.locator(`#${folder}-root`);
    const count = await locator.count();
    if (count !== 1) {
      consoleErrors.push(`[${width}] #${folder}-root count=${count}`);
      continue;
    }
    await locator.screenshot({ path: join(OUT, `${folder}-${width}.png`) });
    shots++;
  }
  await page.close();
  console.log(`verify-sections: width ${width} done`);
}

await browser.close();
console.log(`verify-sections: ${shots} screenshots in verify/out/`);
console.log(`console errors (${consoleErrors.length}):`);
for (const e of consoleErrors.slice(0, 20)) console.log(`  ${e}`);
console.log(`failed requests (${failedRequests.length}):`);
for (const f of failedRequests.slice(0, 20)) console.log(`  ${f}`);

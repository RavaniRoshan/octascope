#!/usr/bin/env node
// Browser smoke test for the studio: wait for DuckDB-WASM seed init, run a
// gallery question, verify rows + caveats appear, check settings dialog.
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(root, 'studio', 'verify', 'out');
const URL = process.env.STUDIO_URL || 'http://127.0.0.1:5174/';
const candidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);
const executablePath = candidates.find((p) => existsSync(p));

let failed = false;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` :: ${detail}` : ''}`);
  if (!ok) failed = true;
};

const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
const failedRequests = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('requestfailed', (r) => {
  // DuckDB's nested worker cancels its own speculative dep requests in dev.
  if (r.failure()?.errorText === 'net::ERR_ABORTED' && r.url().includes('/node_modules/')) return;
  failedRequests.push(`${r.url()} ${r.failure()?.errorText}`);
});

try {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  check('page title mentions octascope', (await page.title()).includes('octascope'));
  check('app shell rendered', await page.locator('.app-shell').isVisible());
  await page.getByText(/Seed ready:|Seed data is incomplete/).first().waitFor({ timeout: 120000 });
  const status = await page.locator('.data-note').count() ? 'ready' : 'incomplete';
  check('DuckDB-WASM init completed', status === 'ready', status);
  if (status === 'ready') {
    const note = await page.locator('.data-note').innerText();
    check('all 7 seed tables loaded', /7 tables loaded/.test(note), note);

    await page.locator('.chips .chip').first().click();
    await page.locator('.result .results-table tbody tr').first().waitFor({ timeout: 30000 });
    const rows = await page.locator('.result .results-table tbody tr').count();
    check('gallery question returned rows', rows > 0, `${rows} rows`);
    check('caveat chips shown', (await page.locator('.caveat-chip').count()) > 0);
    check('SQL editor populated', (await page.locator('.cm-content').innerText()).includes('SELECT'));
    check('chart toolbar rendered', (await page.locator('.chart-toolbar').count()) === 1);

    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    check('Settings dialog opens', await page.locator('.dialog').isVisible());
    await page.locator('.dialog').getByRole('button', { name: 'Close', exact: true }).click();
    check('Settings dialog closes', (await page.locator('.dialog').count()) === 0);

    await page.getByRole('button', { name: /History/ }).click();
    check('History drawer opens', await page.locator('.drawer').isVisible());
    await page.keyboard.press('Escape');
    check('History drawer closes on Escape', (await page.locator('.drawer').count()) === 0);

    mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: join(OUT, 'studio-result.png'), fullPage: true });
    console.log(`studio smoke screenshot: ${join(OUT, 'studio-result.png')}`);

    // Landing-page "Try this question" links prefill the ask box via #/ask/.
    const asked = 'Which repos trended most in the past month on 2025-05-01?';
    const prefill = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    await prefill.goto(`${URL}#/ask/${encodeURIComponent(asked)}`, { waitUntil: 'domcontentloaded' });
    await prefill.locator('.askbar-input').waitFor({ timeout: 15000 });
    check('landing prefill link works', (await prefill.locator('.askbar-input').inputValue()) === asked);
    await prefill.close();
  }
} catch (e) {
  check('smoke run', false, String(e).slice(0, 300));
} finally {
  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('no failed requests', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));
  await browser.close();
}
process.exit(failed ? 1 : 0);

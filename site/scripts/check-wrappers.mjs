// Assert the nine section wrappers appear in the mandated order in src/App.jsx
// and that each section's App.jsx + style.css exist. Exits 1 on failure.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const expected = [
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
const src = readFileSync(join(root, 'src', 'App.jsx'), 'utf8');
const found = [...src.matchAll(/id="([a-z-]+-root)"/g)].map((m) => m[1].replace(/-root$/, ''));
const ok = JSON.stringify(found) === JSON.stringify(expected);
console.log(ok ? 'PASS wrappers in order: ' + found.join(' → ') : `FAIL wrappers: ${JSON.stringify(found)}`);
let allExist = true;
for (const folder of expected) {
  for (const file of ['App.jsx', 'style.css']) {
    const p = join(root, 'src', 'sections', folder, file);
    if (!existsSync(p)) {
      console.log(`FAIL missing ${folder}/${file}`);
      allExist = false;
    }
  }
}
if (ok && allExist) console.log('check-wrappers: all sections PASS');
process.exit(ok && allExist ? 0 : 1);

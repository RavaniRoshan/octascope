// Assert the nine octascope section wrappers appear in the intended order in
// src/App.jsx, and that each section component exists. Exits 1 on failure.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const expected = [
  'announcement',
  'navigation',
  'hero',
  'use-cases',
  'answers',
  'architecture',
  'resources',
  'cta',
  'footer',
];
const src = readFileSync(join(root, 'src', 'App.jsx'), 'utf8');
const found = [...src.matchAll(/id="([a-z-]+-root)"/g)].map((m) => m[1].replace(/-root$/, ''));
const ok = JSON.stringify(found) === JSON.stringify(expected);
console.log(ok ? `PASS wrappers in order: ${found.join(' → ')}` : `FAIL wrappers: ${JSON.stringify(found)}`);
let allExist = true;
for (const folder of expected) {
  const p = join(root, 'src', 'sections', folder, 'App.jsx');
  if (!existsSync(p)) {
    console.log(`FAIL missing ${folder}/App.jsx`);
    allExist = false;
  }
}
if (ok && allExist) console.log('check-wrappers: all sections PASS');
process.exit(ok && allExist ? 0 : 1);

#!/usr/bin/env node
// Scope checker (plan.md §4.4 step 5): asserts every section style.css has
// exactly one top-level @scope (.<folder>-root) block, only @font-face /
// @keyframes besides it at top level, prefixed keyframe names with updated
// animation uses, and no html/body/:root/#root selectors inside the scope.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = dirname(dirname(fileURLToPath(import.meta.url)));
const SECTIONS = [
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
const GROUP = new Set(['media', 'supports', 'layer', 'container']);

function parseNodes(text) {
  const nodes = [];
  const n = text.length;
  let i = 0;
  while (i < n) {
    const start = i;
    let dp = 0, db = 0, inStr = null, inComment = false, j = i, found = null;
    while (j < n) {
      const c = text[j];
      if (inComment) {
        if (c === '*' && text[j + 1] === '/') { inComment = false; j += 2; continue; }
        j++; continue;
      }
      if (inStr) {
        if (c === '\\') { j += 2; continue; }
        if (c === inStr) inStr = null;
        j++; continue;
      }
      if (c === '/' && text[j + 1] === '*') { inComment = true; j += 2; continue; }
      if (c === '"' || c === "'") { inStr = c; j++; continue; }
      if (c === '(') dp++;
      else if (c === ')') dp--;
      else if (c === '[') db++;
      else if (c === ']') db--;
      else if (dp === 0 && db === 0 && (c === '{' || c === ';')) { found = c; break; }
      j++;
    }
    if (!found) {
      const tail = text.slice(start);
      if (tail.trim()) nodes.push({ prelude: tail, body: null, raw: tail, stmt: false, trailing: true });
      break;
    }
    const prelude = text.slice(start, j);
    if (found === ';') {
      nodes.push({ prelude, body: null, raw: text.slice(start, j + 1), stmt: true, trailing: false });
      i = j + 1;
      continue;
    }
    let depth = 1, k = j + 1, s2 = null, c2 = false;
    while (k < n && depth > 0) {
      const c = text[k];
      if (c2) {
        if (c === '*' && text[k + 1] === '/') { c2 = false; k += 2; continue; }
        k++; continue;
      }
      if (s2) {
        if (c === '\\') { k += 2; continue; }
        if (c === s2) s2 = null;
        k++; continue;
      }
      if (c === '/' && text[k + 1] === '*') { c2 = true; k += 2; continue; }
      if (c === '"' || c === "'") { s2 = c; k++; continue; }
      if (c === '{') depth++;
      else if (c === '}') { depth--; if (depth === 0) break; }
      k++;
    }
    nodes.push({ prelude, body: text.slice(j + 1, k), raw: text.slice(start, k + 1), stmt: false, trailing: false });
    i = k + 1;
  }
  return nodes;
}

function stripComments(s) {
  let out = '', inStr = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      out += c;
      if (c === '\\' && i + 1 < s.length) { out += s[++i]; continue; }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'") { inStr = c; out += c; continue; }
    if (c === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2);
      i = end === -1 ? s.length : end + 1;
      out += ' ';
      continue;
    }
    out += c;
  }
  return out;
}

function kindOf(node) {
  if (node.trailing) return 'trailing';
  if (node.stmt) return 'statement';
  const m = stripComments(node.prelude).match(/^\s*@([-\w]+)/);
  if (!m) return 'style';
  const name = m[1].toLowerCase();
  if (name === 'font-face') return 'fontface';
  if (name.endsWith('keyframes')) return 'keyframes';
  if (GROUP.has(name)) return 'group';
  if (name === 'scope') return 'scope';
  return 'atrule';
}

function keyframeName(prelude) {
  const m = stripComments(prelude).match(/@(?:-\w+-)?keyframes\s+([-\w]+)/i);
  return m ? m[1] : null;
}

function rootishInSelector(selAtruleStripped) {
  // Remove attribute selectors to avoid false hits on [data-body] etc.
  const noAttrs = selAtruleStripped.replace(/\[[^\]]*\]/g, '[]');
  const hits = [];
  if (/(^|[\s>+~,:(])(html|body)(?=$|[\s>+~.:#\[:()])/i.test(noAttrs)) hits.push('html/body');
  if (/:root(?![\w-])/i.test(noAttrs)) hits.push(':root');
  if (/(?<![\w-])#root(?![\w-])/i.test(noAttrs)) hits.push('#root');
  return hits;
}

let failures = 0;
function fail(folder, msg) {
  failures++;
  console.log(`FAIL ${folder}: ${msg}`);
}

for (const folder of SECTIONS) {
  const path = join(SITE, 'src/sections', folder, 'style.css');
  const text = readFileSync(path, 'utf8');
  const nodes = parseNodes(text);
  const problems = [];

  const scopes = nodes.filter((nd) => kindOf(nd) === 'scope');
  if (scopes.length !== 1) problems.push(`expected exactly 1 top-level @scope, found ${scopes.length}`);
  if (scopes.length === 1) {
    const pre = stripComments(scopes[0].prelude).replace(/\s+/g, ' ').trim();
    if (pre !== `@scope (.${folder}-root)`) problems.push(`@scope prelude is "${pre}", expected "@scope (.${folder}-root)"`);
  }
  for (const nd of nodes) {
    const k = kindOf(nd);
    if (k === 'trailing') continue;
    if (!['fontface', 'keyframes', 'scope'].includes(k)) {
      problems.push(`unexpected top-level node kind "${k}": ${stripComments(nd.prelude).trim().slice(0, 60)}`);
    }
  }

  const keyframeDefs = nodes.filter((nd) => kindOf(nd) === 'keyframes').map((nd) => keyframeName(nd.prelude));
  for (const name of keyframeDefs) {
    if (!name || !name.startsWith(`${folder}-`)) problems.push(`unprefixed @keyframes name "${name}"`);
  }

  // Walk scope interior.
  const styleBodies = [];
  const walk = (nodeList, insideScope) => {
    for (const nd of nodeList) {
      const k = kindOf(nd);
      if (k === 'keyframes' && insideScope) problems.push(`@keyframes "${keyframeName(nd.prelude)}" nested inside @scope`);
      if (k === 'style' && insideScope) {
        const sel = stripComments(nd.prelude);
        for (const hit of rootishInSelector(sel)) problems.push(`unscoped ${hit} selector: ${sel.trim().slice(0, 80)}`);
        styleBodies.push(nd.body);
      }
      if (k === 'group' || k === 'scope') walk(parseNodes(nd.body), insideScope || k === 'scope');
    }
  };
  for (const sc of scopes) walk(parseNodes(sc.body), true);

  // Animation uses: unprefixed originals must not appear; defined names must be used.
  const animValues = [];
  for (const body of styleBodies) {
    for (const m of body.matchAll(/animation(?:-name)?\s*:\s*([^;{}]*)/gi)) animValues.push(m[1]);
  }
  const tokenOf = (v) => v.split(/[^-\w]+/).filter(Boolean);
  for (const def of keyframeDefs) {
    const orig = def.startsWith(`${folder}-`) ? def.slice(folder.length + 1) : def;
    for (const v of animValues) {
      if (tokenOf(v).includes(orig) && !tokenOf(v).includes(def)) {
        problems.push(`animation value still uses unprefixed "${orig}": ${v.trim()}`);
      }
    }
    if (!animValues.some((v) => tokenOf(v).includes(def))) {
      problems.push(`@keyframes "${def}" is never referenced by an animation`);
    }
  }

  if (problems.length) {
    for (const p of problems) fail(folder, p);
  } else {
    console.log(`PASS ${folder}: 1 @scope, ${nodes.filter((n) => kindOf(n) === 'fontface').length} @font-face, keyframes=[${keyframeDefs.join(', ') || 'none'}]`);
  }
}

if (failures > 0) {
  console.log(`check-scope: ${failures} failure(s)`);
  process.exit(1);
}
console.log('check-scope: all sections PASS');

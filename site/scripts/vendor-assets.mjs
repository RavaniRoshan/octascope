#!/usr/bin/env node
// Vendor every https://assets.21st.dev/… asset referenced by the sections
// (plan.md §4.5). Scans site/src/sections/**/*.{jsx,js,css,json,svg},
// downloads with a browser User-Agent (plain clients can get 403), dedupes
// by content SHA-256, writes site/public/assets/vendor/<sha256-12>-<basename>
// plus assets.manifest.json (url -> {file, sha256, bytes, referrers}).
// Downloaded JSON/SVG/CSS are scanned for nested asset URLs, which are
// vendored too and rewritten (same-directory bare filename) in the
// downloaded file. Source files are never modified; site/vite.config.js
// rewrites manifest URLs to local paths at dev/build time.
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = dirname(dirname(fileURLToPath(import.meta.url)));
const SECTIONS_DIR = join(SITE, 'src/sections');
const VENDOR_DIR = join(SITE, 'public/assets/vendor');
const MANIFEST_PATH = join(VENDOR_DIR, 'assets.manifest.json');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const URL_RE = /https:\/\/assets\.21st\.dev\/[^"'`<>\)\n\r}]+/g;
const TEXT_EXT = new Set(['.json', '.svg', '.css']);

function findUrls(text) {
  const urls = [];
  for (const m of text.matchAll(URL_RE)) {
    let u = m[0].trim();
    while (/[.,;:]$/.test(u)) u = u.slice(0, -1);
    if (u) urls.push(u);
  }
  return urls;
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else if (/\.(jsx|js|css|json|svg)$/i.test(entry.name)) out.push(p);
  }
  return out;
}

async function fetchAsset(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: '*/*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  return Buffer.from(await res.arrayBuffer());
}

function urlPathname(url) {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function sanitizeBasename(url) {
  const path = urlPathname(url);
  let base = path.split('/').filter(Boolean).pop() || 'asset';
  try {
    base = decodeURIComponent(base);
  } catch {
    /* keep raw */
  }
  base = base.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[.-]+/, '').replace(/^-+|-+$/g, '');
  return base || 'asset';
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function main() {
  await mkdir(VENDOR_DIR, { recursive: true });

  // 1. Collect URLs + referrers from section sources.
  const referrers = new Map(); // url -> Set<string>
  const addRef = (url, ref) => {
    if (!referrers.has(url)) referrers.set(url, new Set());
    referrers.get(url).add(ref);
  };
  for (const file of await walk(SECTIONS_DIR)) {
    const text = await readFile(file, 'utf8');
    const rel = relative(SITE, file).split('\\').join('/');
    for (const url of findUrls(text)) addRef(url, rel);
  }

  // 2. Download everything, recursing into nested URLs in JSON/SVG/CSS.
  const buffers = new Map(); // url -> Buffer
  const failures = [];
  const queue = [...referrers.keys()];
  const queued = new Set(queue);
  let nestedCount = 0;
  while (queue.length > 0) {
    const url = queue.shift();
    try {
      const buf = await fetchAsset(url);
      buffers.set(url, buf);
    } catch (err) {
      failures.push(`${url} — ${err.message}`);
      continue;
    }
    const ext = extname(urlPathname(url)).toLowerCase();
    if (TEXT_EXT.has(ext)) {
      for (const nested of findUrls(buffers.get(url).toString('utf8'))) {
        addRef(nested, url);
        if (!queued.has(nested)) {
          queued.add(nested);
          queue.push(nested);
          nestedCount++;
        }
      }
    }
  }

  // 3. Content-hash filenames, deduped by full SHA-256.
  const fileByHash = new Map(); // hash -> filename
  const fileByUrl = new Map(); // url -> filename (from raw content)
  for (const url of [...buffers.keys()].sort()) {
    const hash = sha256(buffers.get(url));
    if (!fileByHash.has(hash)) fileByHash.set(hash, `${hash.slice(0, 12)}-${sanitizeBasename(url)}`);
    fileByUrl.set(url, fileByHash.get(hash));
  }

  // 4. Rewrite nested URLs inside downloaded text files (same vendor dir).
  let rewrittenFiles = 0;
  for (const [url, buf] of buffers) {
    const ext = extname(urlPathname(url)).toLowerCase();
    if (!TEXT_EXT.has(ext)) continue;
    let text = buf.toString('utf8');
    const before = text;
    for (const nested of findUrls(text)) {
      const target = fileByUrl.get(nested);
      if (target) text = text.split(nested).join(target);
    }
    if (text !== before) {
      buffers.set(url, Buffer.from(text, 'utf8'));
      rewrittenFiles++;
    }
  }

  // 5. Write deduped files + manifest.
  const written = new Set();
  const manifest = {};
  let totalBytes = 0;
  for (const url of [...buffers.keys()].sort()) {
    const buf = buffers.get(url);
    const file = fileByUrl.get(url);
    if (!written.has(file)) {
      await writeFile(join(VENDOR_DIR, file), buf);
      written.add(file);
      totalBytes += buf.length;
    }
    manifest[url] = {
      file,
      sha256: sha256(buf),
      bytes: buf.length,
      referrers: [...(referrers.get(url) ?? [])].sort(),
    };
  }
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  console.log(
    `vendor-assets: ${buffers.size} URL(s) -> ${written.size} file(s), ${totalBytes} unique bytes ` +
      `(${nestedCount} nested URL(s) discovered, ${rewrittenFiles} file(s) rewritten, manifest: ${relative(SITE, MANIFEST_PATH)})`
  );
  if (failures.length > 0) {
    console.error(`vendor-assets: ${failures.length} download failure(s):`);
    for (const f of failures) console.error(`  ${f}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`vendor-assets: fatal — ${err.stack || err.message}`);
  process.exit(1);
});

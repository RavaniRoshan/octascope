import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = dirname(fileURLToPath(import.meta.url));

// Load vendor manifest: original 21st.dev URL -> local file under public/assets/vendor/
function loadManifestPairs() {
  const manifestPath = join(rootDir, 'public/assets/vendor/assets.manifest.json');
  if (!existsSync(manifestPath)) return [];
  try {
    const raw = JSON.parse(readFileSync(manifestPath, 'utf8'));
    return Object.entries(raw)
      .map(([url, meta]) => [url, meta.file])
      .filter(([, file]) => typeof file === 'string')
      .sort((a, b) => b[0].length - a[0].length);
  } catch {
    return [];
  }
}

// Replace every vendored asset URL in transformed source with a local,
 // base-relative path so the runtime makes zero requests to 21st.dev.
function localizeAssets() {
  let base = '/';
  let pairs = [];
  return {
    name: 'localize-assets',
    enforce: 'pre',
    configResolved(config) {
      base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      pairs = loadManifestPairs();
    },
    transform(code, id) {
      if (!/\.(jsx?|css|json|svg)(\?.*)?$/.test(id)) return null;
      if (pairs.length === 0) return null;
      let out = code;
      let changed = false;
      for (const [url, file] of pairs) {
        if (out.includes(url)) {
          out = out.split(url).join(`${base}assets/vendor/${file}`);
          changed = true;
        }
      }
      return changed ? { code: out, map: null } : null;
    },
  };
}

export default defineConfig(() => ({
  base: process.env.BASE_PATH || '/',
  plugins: [localizeAssets(), react()],
}));

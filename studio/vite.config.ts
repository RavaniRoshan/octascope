import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const rawBase = process.env.BASE_PATH || '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base,
  // npm workspaces hoist the marketing site's Vite 6 beside studio's Vite 8,
  // so the plugin's peer Vite types differ from this config's. The plugin is
  // runtime-compatible; cast only resolves the duplicate type identities.
  plugins: [react()] as never,
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@duckdb/duckdb-wasm'] },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

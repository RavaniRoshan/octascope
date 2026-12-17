/**
 * Main-thread client for db/worker.ts. Cached init, 20s query timeout,
 * 1000-row display cap via a LIMIT wrap. (plan.md §3.2)
 */

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  truncated: boolean;
  elapsedMs: number;
}

export interface InitResult {
  ok: boolean;
  loaded: string[];
  missing: string[];
  error?: string;
}

export const REQUIRED_TABLES = [
  'events_total',
  'repo_monthly_summary',
  'collections',
  'collection_items',
  'trending_repos',
  'repos',
];

const QUERY_TIMEOUT_MS = 20_000;
const DISPLAY_CAP = 1000;

interface Pending {
  resolve: (v: any) => void;
  reject: (e: Error) => void;
  timer?: ReturnType<typeof setTimeout>;
}

let worker: Worker | null = null;
let seq = 0;
let initPromise: Promise<InitResult> | null = null;
const pending = new Map<number, Pending>();

function ensureWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent) => {
      const data = e.data as any;
      const id = typeof data?.id === 'number' ? data.id : -1;
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      if (p.timer) clearTimeout(p.timer);
      if (data.type === 'error') p.reject(new Error(data.message || 'Database worker error.'));
      else p.resolve(data);
    };
    worker.onerror = (e) => {
      const err = new Error(e.message || 'Database worker crashed.');
      for (const p of pending.values()) {
        if (p.timer) clearTimeout(p.timer);
        p.reject(err);
      }
      pending.clear();
      resetWorker();
    };
  }
  return worker;
}

function resetWorker(): void {
  try {
    worker?.terminate();
  } catch {
    /* ignore */
  }
  worker = null;
  initPromise = null;
}

function send<T>(msg: Record<string, unknown>, timeoutMs?: number): Promise<T> {
  const w = ensureWorker();
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    const entry: Pending = { resolve, reject };
    if (timeoutMs) {
      entry.timer = setTimeout(() => {
        pending.delete(id);
        // A hung DuckDB query cannot reliably be interrupted from here;
        // terminate the worker so the next run starts clean.
        resetWorker();
        reject(new Error(`Query timed out after ${Math.round(timeoutMs / 1000)}s.`));
      }, timeoutMs);
    }
    pending.set(id, entry);
    w.postMessage({ ...msg, id });
  });
}

export function initDb(): Promise<InitResult> {
  if (!initPromise) {
    const baseUrl = import.meta.env.BASE_URL || '/';
    initPromise = send<any>({ type: 'init', baseUrl }, 120_000)
      .then((r) => {
        const missing: string[] = r.missing ?? [];
        const loaded: string[] = r.loaded ?? [];
        const requiredMissing = missing.filter((m) => REQUIRED_TABLES.includes(m));
        return { ok: requiredMissing.length === 0, loaded, missing };
      })
      .catch((err) => {
        resetWorker();
        return Promise.resolve({
          ok: false,
          loaded: [],
          missing: [...REQUIRED_TABLES],
          error: err instanceof Error ? err.message : String(err),
        } satisfies InitResult);
      });
  }
  return initPromise;
}

const LIMIT_RE = /\bLIMIT\b/i;

/** Wrap a query without LIMIT in `SELECT * FROM (...) LIMIT 1001` so we can flag truncation. */
export function wrapWithLimit(sql: string, cap = DISPLAY_CAP): string {
  const trimmed = sql.trim().replace(/;$/, '');
  if (LIMIT_RE.test(trimmed)) return trimmed;
  return `SELECT * FROM (${trimmed}) LIMIT ${cap + 1}`;
}

export async function runSql(
  sql: string,
  opts: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<QueryResult> {
  const init = await initDb();
  if (init.loaded.length === 0) {
    throw new Error(
      'Seed data has not loaded yet, so there is nothing to query. If this is a fresh checkout, the seed parquet files may still be missing from data/seed/.',
    );
  }
  if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  const wrapped = wrapWithLimit(sql);
  const onAbort = () => resetWorker();
  opts.signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const r = await send<any>(
      { type: 'run', sql: wrapped },
      opts.timeoutMs ?? QUERY_TIMEOUT_MS,
    );
    const allRows: Record<string, unknown>[] = r.rows ?? [];
    const truncated = allRows.length > DISPLAY_CAP;
    return {
      columns: r.columns ?? [],
      rows: truncated ? allRows.slice(0, DISPLAY_CAP) : allRows,
      truncated,
      elapsedMs: r.elapsedMs ?? 0,
    };
  } finally {
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

/** Terminate the worker (used on cancel/timeout); next init/run recreates it. */
export function resetDb(): void {
  for (const p of pending.values()) {
    if (p.timer) clearTimeout(p.timer);
    p.reject(new Error('Database worker was reset.'));
  }
  pending.clear();
  resetWorker();
}

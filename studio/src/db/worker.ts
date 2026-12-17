/**
 * DuckDB-WASM worker (plan.md §3.2).
 *
 * This worker hosts DuckDB itself: it creates DuckDB's own bundled worker
 * (mvp/eh ?url imports, single-threaded so no COOP/COEP headers are needed),
 * fetches the seed parquet files from `${base}data/seed/<name>.parquet`,
 * registers them as file buffers and creates one view per table.
 * Missing files (including the optional repo_topics) are reported, never fatal.
 *
 * Protocol (postMessage):
 *   in : {id, type:'init', baseUrl} | {id, type:'run', sql} | {id, type:'cancel'} | {id, type:'reset'}
 *   out: {id, type:'init-result', loaded, missing, error?}
 *        {id, type:'run-result', columns, rows, elapsedMs}
 *        {id, type:'error', message}
 */
import * as duckdb from '@duckdb/duckdb-wasm';
import ehWasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import ehWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';

interface SeedTable {
  view: string;
  file: string;
  optional?: boolean;
}

const SEED_TABLES: SeedTable[] = [
  { view: 'events_total', file: 'events_total.parquet' },
  { view: 'repo_monthly_summary', file: 'repo_monthly_summary.parquet' },
  { view: 'collections', file: 'collections.parquet' },
  { view: 'collection_items', file: 'collection_items.parquet' },
  { view: 'trending_repos', file: 'trending_repos.parquet' },
  { view: 'repos', file: 'repos.parquet' },
  { view: 'repo_topics', file: 'repo_topics.parquet', optional: true },
];

type Db = InstanceType<typeof duckdb.AsyncDuckDB>;
type Conn = Awaited<ReturnType<Db['connect']>>;

let db: Db | null = null;
let conn: Conn | null = null;
let initPromise: Promise<{ loaded: string[]; missing: string[] }> | null = null;

const ctx = self as unknown as {
  postMessage: (msg: unknown) => void;
  onmessage: ((e: MessageEvent) => void) | null;
};

function absolute(url: string): string {
  // Worker global fetch/Request require fully qualified URLs, even in dev.
  return new URL(url, self.location.href).href;
}

function joinBase(base: string, path: string): string {
  const b = base.endsWith('/') ? base : `${base}/`;
  return absolute(`${b}${path}`);
}

function isParquet(bytes: Uint8Array): boolean {
  // Parquet magic "PAR1" at offset 0 (and at the end).
  return bytes.length >= 8 && bytes[0] === 0x50 && bytes[1] === 0x41 && bytes[2] === 0x52 && bytes[3] === 0x31;
}

function serializeValue(v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (typeof v === 'bigint') {
    const n = Number(v);
    return Number.isSafeInteger(n) ? n : v.toString();
  }
  if (v instanceof Date) return v.toISOString();
  if (v instanceof Uint8Array) return Array.from(v);
  if (typeof v === 'object' && typeof (v as { toString?: unknown }).toString === 'function' && Object.prototype.toString.call(v) !== '[object Object]') {
    // Arrow temporal / decimal wrappers etc.
    const s = String(v);
    return s;
  }
  return v;
}

async function doInit(baseUrl: string): Promise<{ loaded: string[]; missing: string[] }> {
  // Force the single-threaded EH bundle: one wasm + one worker asset instead
  // of shipping both MVP and EH (~40 MB saved). Requires WASM exception
  // handling, available in Chrome 114+, Firefox 119+, Safari 17+.
  const bundle = { mainModule: absolute(ehWasm), mainWorker: absolute(ehWorker), pthreadWorker: null };
  if (!bundle.mainWorker) throw new Error('DuckDB-WASM bundle has no worker.');
  const worker = await duckdb.createWorker(bundle.mainWorker);
  const logger = new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING);
  db = new duckdb.AsyncDuckDB(logger, worker);
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  conn = await db.connect();

  const loaded: string[] = [];
  const missing: string[] = [];
  for (const t of SEED_TABLES) {
    try {
      const url = joinBase(baseUrl, `data/seed/${t.file}`);
      const res = await fetch(url);
      if (!res.ok) {
        missing.push(t.view);
        continue;
      }
      const buf = new Uint8Array(await res.arrayBuffer());
      if (!isParquet(buf)) {
        // e.g. an SPA fallback HTML page when the seed is not deployed yet.
        missing.push(t.view);
        continue;
      }
      await db.registerFileBuffer(t.file, buf);
      await conn.query(`CREATE VIEW ${t.view} AS SELECT * FROM read_parquet('${t.file}')`);
      loaded.push(t.view);
    } catch {
      missing.push(t.view);
    }
  }
  return { loaded, missing };
}

function init(baseUrl: string) {
  if (!initPromise) initPromise = doInit(baseUrl);
  return initPromise;
}

async function run(sql: string): Promise<{ columns: string[]; rows: Record<string, unknown>[]; elapsedMs: number }> {
  if (!conn) throw new Error('Database is not initialised yet.');
  const t0 = performance.now();
  const table: any = await conn.query(sql);
  const columns: string[] = (table.schema?.fields ?? []).map((f: any) => f.name as string);
  const rawRows: any[] = typeof table.toArray === 'function' ? table.toArray() : [];
  const rows = rawRows.map((row: any) => {
    const obj: any = typeof row?.toJSON === 'function' ? row.toJSON() : row;
    const out: Record<string, unknown> = {};
    for (const c of columns) {
      out[c] = serializeValue(obj?.[c] ?? row?.[c]);
    }
    return out;
  });
  return { columns, rows, elapsedMs: Math.round(performance.now() - t0) };
}

ctx.onmessage = async (e: MessageEvent) => {
  const data = e.data as { id?: number; type?: string; baseUrl?: string; sql?: string };
  const id = data?.id;
  try {
    if (data.type === 'init') {
      const { loaded, missing } = await init(data.baseUrl || '/');
      ctx.postMessage({ id, type: 'init-result', loaded, missing });
    } else if (data.type === 'run') {
      await init('/');
      const result = await run(data.sql ?? '');
      ctx.postMessage({ id, type: 'run-result', ...result });
    } else if (data.type === 'cancel') {
      try {
        await conn?.cancelSent();
      } catch {
        /* best effort */
      }
      ctx.postMessage({ id, type: 'cancelled' });
    } else if (data.type === 'reset') {
      try {
        await db?.terminate();
      } catch {
        /* ignore */
      }
      db = null;
      conn = null;
      initPromise = null;
      ctx.postMessage({ id, type: 'reset-result' });
    }
  } catch (err) {
    ctx.postMessage({
      id,
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    });
  }
};

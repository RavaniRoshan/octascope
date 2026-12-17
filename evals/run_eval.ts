/**
 * LLM eval runner (plan.md §3.6). Requires a key via env:
 *   OCTO_API_KEY, OCTO_BASE_URL (default OpenAI), OCTO_MODEL (default gpt-4o-mini)
 * Run from studio/: npm run eval -- --limit 5
 *
 * Generates SQL with the real prompt from src/agent/prompts.ts, validates with
 * the real guard, executes candidate + golden SQL against the seed via
 * evals/exec_sql.py (Python DuckDB), and reports execution accuracy.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSqlMessages, buildRepairMessages, extractSql } from '../studio/src/agent/prompts';
import { validateSql } from '../studio/src/db/guard';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const questions = readFileSync(join(root, 'evals', 'questions.jsonl'), 'utf8')
  .split('\n').filter(Boolean).map((l) => JSON.parse(l));

const baseUrl = (process.env.OCTO_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const apiKey = process.env.OCTO_API_KEY || '';
const model = process.env.OCTO_MODEL || 'gpt-4o-mini';
const limitArg = process.argv.indexOf('--limit');
const limit = limitArg >= 0 ? Number(process.argv[limitArg + 1]) : questions.length;
if (!apiKey) {
  console.error('Set OCTO_API_KEY (and optionally OCTO_BASE_URL / OCTO_MODEL) first.');
  process.exit(1);
}

function execSql(items: { id: string; sql: string }[]): Record<string, { columns: string[]; rows: unknown[][] } | { error: string }> {
  const proc = spawnSync('python', [join(root, 'evals', 'exec_sql.py')], {
    input: JSON.stringify({ queries: items }), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
  if (proc.status !== 0) throw new Error(proc.stderr || 'exec_sql.py failed');
  return JSON.parse(proc.stdout);
}

async function chat(messages: { role: string; content: string }[]): Promise<string> {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, temperature: 0.1, messages }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`LLM ${res.status}: ${text.slice(0, 300)}`);
  const json = JSON.parse(text);
  return json.choices?.[0]?.message?.content ?? '';
}

function normalize(rows: unknown[][]): string[] {
  return rows.map((r) => JSON.stringify(r.map((v) => {
    if (typeof v === 'number') return Math.round(v * 1e6) / 1e6;
    if (v && typeof v === 'object' && 'getTime' in v) return String(v);
    return v;
  })));
}
function equal(a: { columns: string[]; rows: unknown[][] }, b: { columns: string[]; rows: unknown[][] }, orderSensitive: boolean) {
  const na = normalize(a.rows);
  const nb = normalize(b.rows);
  if (orderSensitive) return JSON.stringify(na) === JSON.stringify(nb);
  return JSON.stringify([...na].sort()) === JSON.stringify([...nb].sort());
}

async function main() {
  const subset = questions.slice(0, limit);
  const pairs = subset.flatMap((q) => [
    { id: `${q.id}__gold`, sql: q.golden_sql },
  ]);
  const goldens = execSql(pairs);
  const results: Record<string, unknown> = {};
  let pass = 0;
  let firstTryGuard = 0;
  let repairs = 0;
  const t0 = Date.now();

  for (const q of subset) {
    const golden = goldens[`${q.id}__gold`] as { columns: string[]; rows: unknown[][] };
    if ('error' in golden) {
      console.log(`SKIP ${q.id}: golden SQL failed — ${(golden as { error: string }).error}`);
      continue;
    }
    const item = { id: `${q.id}__cand`, question: q.question, sql: '', attempts: 0, error: '' };
    try {
      for (let attempt = 0; attempt <= 2; attempt++) {
        item.attempts = attempt + 1;
        const messages = attempt === 0
          ? buildSqlMessages(q.question)
          : buildRepairMessages(item.sql, item.error);
        item.sql = extractSql(await chat(messages));
        const guard = validateSql(item.sql);
        if (!guard.ok) {
          item.error = guard.reason || 'Guard rejected SQL';
          continue;
        }
        if (attempt === 0) firstTryGuard++;
        const res = execSql([{ id: item.id, sql: item.sql }])[item.id];
        if ('error' in res) {
          item.error = res.error;
          continue;
        }
        const ok = equal(res as { columns: string[]; rows: unknown[][] }, golden, Boolean(q.order_sensitive));
        results[q.id] = { ok, attempts: item.attempts, sql: item.sql };
        if (ok) pass++;
        if (attempt > 0 && ok) repairs++;
        console.log(`${ok ? 'PASS' : 'FAIL'} ${q.id} (${item.attempts} attempt${item.attempts > 1 ? 's' : ''}) ${q.question}`);
        break;
      }
      if (!results[q.id]) {
        results[q.id] = { ok: false, attempts: item.attempts, error: item.error, sql: item.sql };
        console.log(`FAIL ${q.id} (no working SQL) ${item.error}`);
      }
    } catch (err) {
      results[q.id] = { ok: false, error: String(err).slice(0, 300) };
      console.log(`ERR  ${q.id} ${String(err).slice(0, 200)}`);
    }
  }

  const total = Object.keys(results).length || 1;
  const summary = {
    at: new Date().toISOString(),
    git: spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
    provider: baseUrl,
    model,
    dataset_revisions: {
      aggregates: '9cdc02b723ae9e02f9cafcf866767cdb85c919d8',
      github_repos: '63ca9aec787ac1b4da38a6a5200fe45fa59e4a35',
    },
    questions: subset.length,
    evaluated: total,
    execution_accuracy: +(pass / total).toFixed(3),
    first_try_valid_sql: +(firstTryGuard / total).toFixed(3),
    repaired_to_correct: repairs,
    mean_latency_ms: Math.round((Date.now() - t0) / (total || 1)),
    results,
  };
  const dir = join(root, 'evals', 'results');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${new Date().toISOString().slice(0, 10)}-${model.replace(/[^\w.-]/g, '_')}.json`);
  writeFileSync(file, JSON.stringify(summary, null, 2));
  console.log(`\nExecution accuracy: ${pass}/${total} = ${summary.execution_accuracy}`);
  console.log(`Saved ${file}`);
  if (pass / total < 0.6) {
    console.error('Below the 0.60 minimum bar to ship; iterate prompts and re-run.');
    process.exitCode = 1;
  }
}

void main();

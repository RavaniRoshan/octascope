import type { ProviderSettings } from './provider';
import { streamChat, hasUsableKey } from './provider';
import { buildSqlMessages, buildRepairMessages, buildNarrativeMessages, extractSql } from './prompts';
import { validateSql } from '../db/guard';
import { runSql, type QueryResult } from '../db/runner';

export interface TraceStep {
  label: string;
  detail?: string;
  status: 'running' | 'done' | 'error';
}

export interface AskResult extends QueryResult {
  sql: string;
  narrative?: string;
  attempts: number;
  trace: TraceStep[];
}

export interface AskOptions {
  question: string;
  settings: ProviderSettings;
  signal?: AbortSignal;
  explain?: boolean;
  onTrace?: (steps: TraceStep[]) => void;
  onToken?: (token: string) => void;
}

const MAX_REPAIRS = 2;

export async function runGuardedSql(
  sql: string,
  opts: { signal?: AbortSignal } = {},
): Promise<QueryResult & { sql: string }> {
  const guard = validateSql(sql);
  if (!guard.ok) throw new Error(guard.reason || 'SQL rejected by guard.');
  const result = await runSql(sql, { signal: opts.signal });
  return { ...result, sql: sql.trim().replace(/;$/, '') };
}

export async function ask(opts: AskOptions): Promise<AskResult> {
  const { question, settings } = opts;
  if (!hasUsableKey(settings)) {
    throw new Error('Add a provider API key in Settings first (or pick a gallery question, which needs no key).');
  }
  const trace: TraceStep[] = [];
  const emit = (label: string, status: TraceStep['status'], detail?: string) => {
    trace.push({ label, status, detail });
    opts.onTrace?.([...trace]);
  };

  let sql = '';
  let lastError = '';
  let result: QueryResult | null = null;
  let attempts = 0;

  for (let attempt = 0; attempt <= MAX_REPAIRS; attempt++) {
    attempts = attempt + 1;
    if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    emit(attempt === 0 ? 'SQL drafted' : `SQL repaired ${attempt}/${MAX_REPAIRS}`, 'running');
    const messages =
      attempt === 0
        ? buildSqlMessages(question)
        : buildRepairMessages(sql, lastError);
    const raw = await streamChat(messages, {
      settings,
      temperature: 0.1,
      signal: opts.signal,
      onToken: attempt === 0 ? opts.onToken : undefined,
    });
    sql = extractSql(raw);
    if (!sql) {
      lastError = 'The model returned no SQL. If the data cannot answer this question, ask something the seed covers.';
      emit('No SQL returned', 'error', lastError);
      continue;
    }

    const guard = validateSql(sql);
    if (!guard.ok) {
      lastError = guard.reason || 'SQL rejected by guard.';
      emit('SQL rejected by guard', 'error', lastError);
      continue;
    }
    emit('SQL validated', 'done');

    try {
      emit('Executing in DuckDB…', 'running');
      result = await runSql(sql, { signal: opts.signal });
      emit(`Executed in ${result.elapsedMs} ms`, 'done', result.truncated ? 'Showing first 1,000 rows.' : undefined);
      break;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || opts.signal?.aborted) throw err;
      lastError = err instanceof Error ? err.message : String(err);
      emit('Execution failed', 'error', lastError);
      result = null;
    }
  }

  if (!result) {
    throw new Error(lastError || 'Could not produce a working query after 2 repair attempts.');
  }

  let narrative: string | undefined;
  if (opts.explain !== false) {
    if (result.rows.length === 0) {
      narrative = 'No rows matched this query in the bundled seed.';
    } else {
      try {
        emit('Writing summary from the returned rows…', 'running');
        narrative = (
          await streamChat(buildNarrativeMessages(question, result.columns, result.rows), {
            settings,
            temperature: 0.2,
            signal: opts.signal,
          })
        ).trim();
        if (narrative) emit('Summary ready', 'done');
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || opts.signal?.aborted) throw err;
        narrative = `Returned ${result.rows.length} row${result.rows.length === 1 ? '' : 's'}.`;
      }
    }
  }

  return { ...result, sql: sql.trim().replace(/;$/, ''), narrative, attempts, trace };
}

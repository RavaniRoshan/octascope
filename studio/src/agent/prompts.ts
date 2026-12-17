import type { ChatMessage } from './provider';
import { SCHEMA_TEXT } from '../db/schema';

const RULES = [
  'Dialect: DuckDB SQL (Postgres-flavoured).',
  'Return exactly ONE statement that starts with SELECT or WITH. No other keywords such as ATTACH, COPY, CREATE, INSERT, PRAGMA, SET, LOAD.',
  'Never call read_csv, read_json, read_text, read_blob, parquet_scan or glob. Query the views listed below.',
  'repo_monthly_summary.month is VARCHAR: always CAST(month AS DATE) when filtering, grouping or ordering by month.',
  'NEVER use repo_monthly_summary.issues (broken) or repo_monthly_summary.pull_request_creators (suspect).',
  'For leaderboards on repos, filter deleted repos: COALESCE(is_deleted, false) = false.',
  'trending_repos is a trimmed leaderboard (top 10 All; top 5 per language past_week Mondays). total_score is a ranking composite, not a raw count.',
  'events_total values after 2025-05-24 are lower bounds (minutely estimates), not exact counts.',
  'Always include a LIMIT (default 100, at most 500 unless the user explicitly asks for more) and an ORDER BY when the question implies a ranking.',
  'Alias output columns clearly. Join repos to get repo names for ids.',
  'If the available data cannot answer the question, say so in one short sentence instead of inventing SQL.',
  'Output SQL only, optionally wrapped in a single ```sql code fence. No explanation.',
].join('\n');

const FEWSHOT = [
  'Example question: Which repos trended most in the past month on 2025-05-01?\nExample SQL:\nSELECT r.repo_name, t.stars, t.forks, t.total_score FROM trending_repos t JOIN repos r ON r.repo_id = t.repo_id WHERE t.language = \'All\' AND t.period = \'past_month\' AND CAST(t.dt AS DATE) = DATE \'2025-05-01\' AND COALESCE(r.is_deleted, false) = false ORDER BY t.total_score DESC LIMIT 10',
  'Example question: How many events were added each month in 2025?\nExample SQL:\nSELECT CAST(DATE_TRUNC(\'month\', record_time) AS DATE) AS month, SUM(events_increment) AS events_added FROM events_total WHERE record_time >= TIMESTAMP \'2025-01-01\' AND record_time < TIMESTAMP \'2026-01-01\' GROUP BY 1 ORDER BY 1 LIMIT 12',
].join('\n\n');

export function buildSqlMessages(question: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You are the SQL writer for octascope studio, an analytics tool over a small OSSInsight GitHub dataset seed, queried with DuckDB.\n\nSchema (views you may query):\n${SCHEMA_TEXT}\n\nRules:\n${RULES}\n\n${FEWSHOT}`,
    },
    { role: 'user', content: question },
  ];
}

export function buildRepairMessages(sql: string, error: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: `You fix DuckDB SQL for octascope studio. The previous SQL failed. Return corrected SQL only (optionally in one \`\`\`sql fence), obeying these rules:\n${RULES}\n\nSchema:\n${SCHEMA_TEXT}`,
    },
    { role: 'user', content: `Failing SQL:\n${sql}\n\nError:\n${error}\n\nFix the SQL; return SQL only.` },
  ];
}

export function buildNarrativeMessages(
  question: string,
  columns: string[],
  rows: Record<string, unknown>[],
): ChatMessage[] {
  const shown = rows.slice(0, 20);
  return [
    {
      role: 'system',
      content:
        'You write a 2-4 sentence summary of a query result for octascope studio. Use ONLY numbers and names that appear in the rows provided. Never invent values, trends, or causes. If there are no rows, say no rows matched. Mention the limits that apply: repo_monthly_summary covers collection repos only; trending_repos is a trimmed top-10/top-5 leaderboard and total_score is a ranking composite; events_total after 2025-05-24 are lower bounds (estimates). Plain prose, no markdown table.',
    },
    {
      role: 'user',
      content: `Question: ${question}\n\nColumns: ${columns.join(', ')}\nRow count: ${rows.length}\nRows (first ${shown.length}):\n${JSON.stringify(shown)}`,
    },
  ];
}

/** Extract SQL from a model reply: prefer the first ```sql fence, else strip fences. */
export function extractSql(text: string): string {
  const fenced = text.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  let sql = (fenced ? fenced[1] : text).trim();
  // Drop any prose before the first SELECT/WITH if present.
  const start = sql.search(/\b(SELECT|WITH)\b/i);
  if (start > 0) sql = sql.slice(start);
  return sql.trim();
}

/** Per-table data-quality metadata (plan.md §2.4). Shown as chips in the UI
 *  and carried into agent prompts. */

export interface TableCaveat {
  table: string;
  coverage: string;
  notes: string;
  badge: string;
  cutoff?: string;
}

export const TABLE_CAVEATS: TableCaveat[] = [
  {
    table: 'events_total',
    coverage: 'Minutely estimates, 2024-05-27 to 2026-12-02 (about 1.26M rows). Last total 12,248,722,654.',
    notes:
      'Estimates, not exact counts. Events after 2025-05-24 are lower bounds, and 2026-03 to 2026-08 non-push event types collapsed in the raw events, so totals in that window are undercounts. Never present derived totals as exact.',
    badge: 'Estimates · post-2025-05-24 lower bounds',
  },
  {
    table: 'repo_monthly_summary',
    coverage: 'Collection repos only (repos in collection_items), 179,930 rows, months 2011-02-01 to 2026-11-01. Includes bots.',
    notes:
      'Never use `issues` (broken) or `pull_request_creators` (suspect) from this table. `month` is VARCHAR: always CAST(month AS DATE). State "collection repos only" when answering from it.',
    badge: 'Collection repos only · CAST(month AS DATE)',
  },
  {
    table: 'trending_repos',
    coverage: 'Trimmed leaderboard of mv_trending_repos (about 78k rows, 8,800 repos, 2023-07-29 to 2026-11-03).',
    notes:
      '`total_score` is OSSInsight\u2019s ranking composite, not a raw count; never relabel it as stars/forks/PRs. Junk rows with empty language/period and contributor_logins were dropped.',
    badge: 'Trimmed leaderboard',
    cutoff: 'Top 10 for language = \u2018All\u2019 for every (dt, period); top 5 per language for past_week on Mondays only.',
  },
  {
    table: 'collections',
    coverage: '102 collections.',
    notes: '`past_month_visits` is a stale snapshot metric, not live traffic. Respect deleted_at IS NULL.',
    badge: 'Snapshot metrics · deleted_at IS NULL',
  },
  {
    table: 'collection_items',
    coverage: 'Collection membership (max 299 items per collection).',
    notes: 'Respect deleted_at IS NULL. stars_total / pull_requests_total are snapshot totals for the item.',
    badge: 'deleted_at IS NULL',
  },
  {
    table: 'repos',
    coverage: 'Dimension table for the seed universe (collections \u222a monthly summary \u222a trimmed trending). Snapshot from github_repos (last refresh 2026-10-22).',
    notes:
      'About 24% of upstream rows were never refreshed: zero stars/forks or empty strings mean "unknown", not "none". Filter NOT is_deleted (COALESCE(is_deleted,false)=false) for leaderboards unless the user asks about deleted repos.',
    badge: '24% never refreshed · filter deleted repos',
  },
  {
    table: 'repo_topics',
    coverage: 'Topics for seed-universe repos (optional table; may be absent from the seed).',
    notes: 'Only present when the seed pipeline built it. Do not assume it exists.',
    badge: 'Optional table',
  },
];

export const KNOWN_TABLES = TABLE_CAVEATS.map((c) => c.table);

const caveatByTable = new Map(TABLE_CAVEATS.map((c) => [c.table, c]));

export function caveatForTable(table: string): TableCaveat | undefined {
  return caveatByTable.get(table.toLowerCase());
}

/** Detect which known tables a SQL string references (word-bounded, case-insensitive). */
export function tablesReferenced(sql: string): string[] {
  if (!sql) return [];
  const found: string[] = [];
  for (const t of KNOWN_TABLES) {
    if (new RegExp(`\\b${t}\\b`, 'i').test(sql)) found.push(t);
  }
  return found;
}

export function caveatsForSql(sql: string): TableCaveat[] {
  return tablesReferenced(sql)
    .map((t) => caveatForTable(t))
    .filter((c): c is TableCaveat => Boolean(c));
}

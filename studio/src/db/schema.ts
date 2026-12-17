/** Compact schema text carried into agent prompts (plan.md §2.3 + caveats). */

export interface TableSchema {
  name: string;
  columns: { name: string; type: string }[];
  caveat: string;
}

export const TABLE_SCHEMAS: TableSchema[] = [
  {
    name: 'events_total',
    columns: [
      { name: 'record_time', type: 'TIMESTAMP' },
      { name: 'events_increment', type: 'BIGINT' },
      { name: 'events_total', type: 'BIGINT' },
    ],
    caveat: 'Minutely estimates; post-2025-05-24 values are lower bounds, never exact.',
  },
  {
    name: 'repo_monthly_summary',
    columns: [
      { name: 'repo_id', type: 'INTEGER' },
      { name: 'month', type: 'VARCHAR' },
      { name: 'stars', type: 'BIGINT' },
      { name: 'pull_requests', type: 'BIGINT' },
      { name: 'pull_request_creators', type: 'BIGINT' },
      { name: 'issues', type: 'BIGINT' },
      { name: 'issue_creators', type: 'BIGINT' },
    ],
    caveat:
      'Collection repos only. month is VARCHAR: always CAST(month AS DATE). NEVER use issues (broken) or pull_request_creators (suspect).',
  },
  {
    name: 'collections',
    columns: [
      { name: 'id', type: 'INTEGER' },
      { name: 'name', type: 'VARCHAR' },
      { name: 'public', type: 'BOOLEAN' },
      { name: 'past_month_visits', type: 'BIGINT' },
      { name: 'created_at', type: 'TIMESTAMP' },
      { name: 'updated_at', type: 'TIMESTAMP' },
      { name: 'deleted_at', type: 'TIMESTAMP' },
    ],
    caveat: '102 collections. past_month_visits is a stale snapshot. Filter deleted_at IS NULL.',
  },
  {
    name: 'collection_items',
    columns: [
      { name: 'id', type: 'INTEGER' },
      { name: 'collection_id', type: 'INTEGER' },
      { name: 'repo_name', type: 'VARCHAR' },
      { name: 'repo_id', type: 'INTEGER' },
      { name: 'last_month_rank', type: 'INTEGER' },
      { name: 'last_2nd_month_rank', type: 'INTEGER' },
      { name: 'stars_total', type: 'BIGINT' },
      { name: 'pull_requests_total', type: 'BIGINT' },
      { name: 'issues_total', type: 'BIGINT' },
      { name: 'created_at', type: 'TIMESTAMP' },
      { name: 'updated_at', type: 'TIMESTAMP' },
      { name: 'deleted_at', type: 'TIMESTAMP' },
    ],
    caveat: 'Filter deleted_at IS NULL. Join collections on collection_id = collections.id.',
  },
  {
    name: 'trending_repos',
    columns: [
      { name: 'dt', type: 'TIMESTAMP' },
      { name: 'language', type: 'VARCHAR' },
      { name: 'period', type: 'VARCHAR' },
      { name: 'repo_id', type: 'INTEGER' },
      { name: 'stars', type: 'BIGINT' },
      { name: 'forks', type: 'BIGINT' },
      { name: 'pull_requests', type: 'BIGINT' },
      { name: 'pushes', type: 'BIGINT' },
      { name: 'total_score', type: 'DOUBLE' },
    ],
    caveat:
      "Trimmed: top 10 for language='All' every day/period; top 5 per language past_week on Mondays. total_score is a ranking composite, not a raw count. language values include 'All' + ~41 languages; period is past_24_hours|past_week|past_month|past_3_months. Join repos for names.",
  },
  {
    name: 'repos',
    columns: [
      { name: 'repo_id', type: 'INTEGER' },
      { name: 'repo_name', type: 'VARCHAR' },
      { name: 'owner_login', type: 'VARCHAR' },
      { name: 'description', type: 'VARCHAR' },
      { name: 'primary_language', type: 'VARCHAR' },
      { name: 'license', type: 'VARCHAR' },
      { name: 'stars', type: 'BIGINT' },
      { name: 'forks', type: 'BIGINT' },
      { name: 'is_fork', type: 'BOOLEAN' },
      { name: 'is_archived', type: 'BOOLEAN' },
      { name: 'is_deleted', type: 'BOOLEAN' },
      { name: 'created_at', type: 'TIMESTAMP' },
      { name: 'pushed_at', type: 'TIMESTAMP' },
    ],
    caveat:
      '24% of upstream rows never refreshed: 0/empty = unknown, not none. For leaderboards filter COALESCE(is_deleted,false)=false.',
  },
  {
    name: 'repo_topics',
    columns: [
      { name: 'repo_id', type: 'INTEGER' },
      { name: 'topic', type: 'VARCHAR' },
    ],
    caveat: 'Optional table; may not exist in the seed. Avoid unless the user asks about topics.',
  },
];

export const SCHEMA_TEXT = TABLE_SCHEMAS.map(
  (t) =>
    `${t.name}(${t.columns.map((c) => `${c.name} ${c.type}`).join(', ')})\n  -- ${t.caveat}`,
).join('\n');

# Data caveats and guardrails

Every answer in the studio is constrained by these facts; they are carried into the LLM prompt and displayed as chips when relevant tables are used.

| Table | Caveat |
|---|---|
| `repo_monthly_summary` | Covers **collection repos only**, includes bots. `month` is VARCHAR — always `CAST(month AS DATE)`. `issues` is broken and `pull_request_creators` is suspect — never query them. |
| `trending_repos` | Trimmed leaderboard, not the full 15.4M-row table. Top 10 for All on every snapshot; top 5 per language for `past_week` on Mondays. `total_score` is OSSInsight's composite ranking score, not a count of stars/forks/PRs. Snapshots end 2026-11-03. |
| `events_total` | Minutely **estimates**. Events after 2025-05-24 are lower bounds. Non-push events collapse in 2026-03 → 2026-08 in the raw events, so totals there undercount. Never present derived totals as exact. |
| `repos` | Snapshot from github_repos (last refresh 2026-10-22). About 24% of upstream rows were never refreshed: zero stars/forks and empty strings mean unknown, not none. 21.1M upstream rows are deleted, 89M have NULL `created_at`. Filter `COALESCE(is_deleted, false) = false` for leaderboards. |
| `collections` / `collection_items` | 102 collections; respect `deleted_at IS NULL`. `past_month_visits` is a stale snapshot metric. |
| `repo_topics` | Optional table; may be absent from a seed build. |

## Upstream defects documented in the source README (not exposed in v1)

- Events after 2025-05-24 are lower bounds; after 2025-10-09 some payload fields become unknown/zero.
- 2026-03 → 2026-08 non-push event types collapsed in `github-events`.
- `mv_repo_monthly_summary.issues` broken; `pull_request_creators` suspect.
- `mv_repo_countries_issue_creator_role` has a window bug; `pr_reviewer` contaminated with stars.
- `mv_repo_pull_request_creators` merged flag missing after 2025-10-09; incomplete refresh.
- `db_repos`/`js_framework_repos`/etc. and `trending_repos` are legacy tables from 2022–2023.
- `mv_github_area_yearly`, `mv_org_monthly_stars`, `mv_repo_pr_commenter_countries` are undocumented 2022–2023 snapshots.

## Attribution

Data: OSSInsight (PingCAP), Open Data Commons Attribution License (ODC-BY 1.0). Not affiliated with OSSInsight, PingCAP, or GitHub.

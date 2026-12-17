# Dataset contract

All data comes from the four OSSInsight Hugging Face datasets released 2026-12-08 under ODC-BY 1.0. Queries and the build pipeline pin these revisions:

| Dataset | Pinned revision |
|---|---|
| `ossinsight/ossinsight-aggregates` | `9cdc02b723ae9e02f9cafcf866767cdb85c919d8` |
| `ossinsight/github-repos` | `63ca9aec787ac1b4da38a6a5200fe45fa59e4a35` |
| `ossinsight/github-users` | `7a7bfb45be274a4a59ccbd1c5ba812623561f62a` |
| `ossinsight/github-events` | `66f7b7304521b9d839f62a354b36e398fbe2b0a2` |

The studio bundles a seed under `studio/public/data/seed/`, built by `pipeline/build_seed.py`. `seed-manifest.json` records source revisions, row counts, hashes, the GitHub API fallback method used for the repo dimension, and all limitations.

## Bundled tables

- `events_total(record_time TIMESTAMP, events_increment BIGINT, events_total BIGINT)` — full copy, 1,260,299 rows, 2024-05-27 → 2026-12-02, last total 12,248,722,654.
- `repo_monthly_summary(repo_id, month VARCHAR, stars, pull_requests, pull_request_creators, issues, issue_creators)` — full copy, 179,930 rows.
- `collections(...)`, `collection_items(...)` — full copies.
- `trending_repos` — trimmed: for every `(dt, language, period)`, top 10 for `language='All'`; top 5 per language for `past_week` on Mondays. `period=''`, `language=''`, and `contributor_logins` dropped. About 78k rows, 8.8k repos, snapshots 2023-07-29 → 2026-11-03.
- `repos` — dimension built from the live GitHub API (by full name for collection repos, then by id in frequency order for trending repos) on the build date. Snapshot fields only.
- `repo_topics` — optional; built when the pinned `github_repo_topics` file has finished downloading.

## Not exposed

Raw `github_events` (303 GB), `github_users`, all person-level aggregates, and the person-level `contributor_logins` column are deliberately excluded. No profiles and no live GitHub scraping. Aggregate use only; GitHub ToS apply.

## Rebuilding

```sh
cd pipeline
uv run python build_seed.py
uv run python verify_seed.py
```

The pipeline needs `gh auth token` or `GH_TOKEN`/`GITHUB_TOKEN` (authenticated GitHub API, ~5000 requests/hour) and network access to Hugging Face. The dim build attempts at most 4,200 API calls, prioritising collection repos by name; unresolved repos are counted in the manifest, never invented. Re-run evals after any seed rebuild.

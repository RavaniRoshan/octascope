# Evaluation report

## Deterministic gates (run in CI, no key required)

| Check | Result |
|---|---|
| Seed verification (`pipeline/verify_seed.py`) | ALL PASS — 7 tables, 12.7 MB, pinned revisions, no forbidden columns, 78,159-row trimmed trending, max events total 12,248,722,654 |
| Golden SQL (`evals/check_golden_sql.py`) | 40/40 pass across 6 categories: trending 10, monthly_summary 10, collections 6, repos 6, events_total 4, caveat 4 |
| Studio unit tests (`npm test -w studio`) | 55/55 pass |
| Landing wrapper order (`npm run check-wrappers -w site`) | 9/9 sections in order |
| Marketing wrapper order (`site/scripts/check-wrappers.mjs`) | 9/9 in order |
| Studio browser smoke (`site/scripts/smoke-studio.mjs`) | DuckDB init, gallery query, chart/table/caveats, settings, history — all pass, no console errors |
| Landing visual verification (`npm run verify-sections -w site`) | 36 screenshots (9 sections × 1440/991/768/480 px), no console errors, no failed requests |
| Live Pages verification (post-merge) | `https://RavaniRoshan.github.io/octascope/` renders all 9 wrappers with zero console errors/failed requests; `https://RavaniRoshan.github.io/octascope/app/` passes the same browser smoke as local (7 seed tables, gallery query, caveats, settings, history) |

## LLM evaluation

The eval runner (`evals/run_eval.ts`) uses the exact production prompt, SQL guard and 40-question set. It records execution accuracy, first-try valid SQL rate, repair success, latency, provider, model, git sha and pinned dataset revisions in `evals/results/`.

**No LLM run has been recorded yet.** This environment has no LLM API key, so no execution-accuracy number can be reported honestly. Run it with your own key:

```sh
OCTO_API_KEY=... OCTO_BASE_URL=https://api.openai.com/v1 OCTO_MODEL=gpt-4o-mini npm run eval -w studio
```

The runner exits non-zero if execution accuracy is below 0.60, the minimum bar to ship. Commit the resulting file from `evals/results/` and update this section with the real numbers before publishing a v1 release claim. Do not substitute an estimate.

## Known limits

- The seed's `repos` dimension resolves 4,102 of the ~8,800 trending repo ids (GitHub API budget capped at 4,200 calls); unresolved ids remain queryable by `repo_id` but have no name join. The manifest records this.
- `trending_repos` is a trimmed leaderboard; the full 15.4M-row table is not exposed in v1.
- Raw GitHub events (303 GB) are excluded; only `events_total` estimates are available.
- The landing page is octascope's own page. A captured layout was used only as a design reference; its copy, logos, portraits, links and fonts are not shipped. `plan.md` §4 records the original reference spec; the as-built note there supersedes it.

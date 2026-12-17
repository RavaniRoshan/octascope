# octascope

**Ask GitHub anything.** A local-first, AI-native successor to OSSInsight: ask a question in plain English, watch an agent write DuckDB SQL, run it in your browser over OSSInsight's released GitHub dataset, and get a table, chart, and caveated summary back.

- **Live (after Pages deploy):** marketing `https://RavaniRoshan.github.io/octascope/`, studio `https://RavaniRoshan.github.io/octascope/app/`
- **Data:** OSSInsight (PingCAP), ODC-BY 1.0, pinned Hugging Face revisions. Not affiliated with OSSInsight, PingCAP, or GitHub.
- **Status:** v1 in progress; see `plan.md` for the full specification and `docs/` for details.

## Why

OSSInsight shut down on 2026-12-04 (API 410, Data Explorer retired, widgets frozen). On 2026-12-08 its dataset was released under ODC-BY 1.0. octascope opens that data with a browser-only analytics studio — no server, no database, no tracking. An LLM is optional and BYOK; the gallery runs verified SQL with no key at all.

## Repo layout

| Path | What it is |
|---|---|
| `site/` | octascope's own landing page in React (Vite, JSX), designed from a reference capture but written for this product. Deploys to the Pages site root. |
| `studio/` | Product: Vite + React + TypeScript, DuckDB-WASM, agent loop, charts, gallery. Deploys under `/octascope/app/`. |
| `pipeline/` | Builds the small seed dataset from pinned Hugging Face revisions. |
| `evals/` | 40 golden SQL questions, CI check, LLM eval runner, recorded results. |
| `docs/` | Dataset contract, caveats, eval report. |
| `.github/workflows/` | CI and GitHub Pages deployment. |

## Local development

```sh
npm ci                       # npm workspaces: site + studio
npm run dev:site             # http://localhost:5173/
npm run dev:studio           # http://localhost:5174/
npm test                     # studio unit tests (55)
npm run check-wrappers -w site # landing page wrapper order check
npm run build                # both production builds
```

The seed Parquet files are committed under `studio/public/data/seed/`; the studio loads all seven views into DuckDB-WASM on first visit. To rebuild them:

```sh
cd pipeline
uv run python build_seed.py     # needs gh auth token or GH_TOKEN
uv run python add_topics.py     # optional, from the cached topics file
uv run python verify_seed.py
```

## How the agent works

1. Draft SQL from the question, a compact schema, caveats, and few-shot examples.
2. Validate with a pessimistic read-only guard (single `SELECT`/`WITH` only; no DDL/DML/file functions/`httpfs`).
3. Execute in DuckDB-WASM with a 20 s timeout and a 1,000-row display cap.
4. On error, send the exact error back for up to two repairs.
5. Render chart, table, narrative, and caveat chips. Narrative only uses numbers present in the result rows.

Keys are stored only if you choose "Remember on this device" (localStorage); otherwise sessionStorage. The key is sent only to the provider you configure. No results or keys are sent anywhere by octascope itself.

Presets: OpenAI, OpenRouter, Groq, Ollama (`http://localhost:11434/v1`), plus Anthropic native messages API. For the LLM eval runner, set `OCTO_API_KEY`, `OCTO_BASE_URL`, `OCTO_MODEL` and run `npm run eval -w studio` (or `-- --limit 5`).

## Verification

- `uv run --with duckdb python evals/check_golden_sql.py` — 40/40 golden SQL queries execute against the committed seed (CI gate).
- `npm test -w studio` — 55 unit tests covering the SQL guard, share links, CSV, chart selection, and caveats.
- `npm run verify-sections -w site` - Playwright screenshots of all 9 wrappers at 1440/991/768/480 px into `site/verify/out/`; zero console errors and zero failed requests.
- `node site/scripts/smoke-studio.mjs` — browser smoke: DuckDB init, gallery query, chart/table/caveats, settings and history.

See `docs/eval-report.md` for recorded numbers and known limits.

## Data caveats (summary)

- `repo_monthly_summary`: collection repos only; `month` is VARCHAR; `issues` broken; `pull_request_creators` suspect.
- `trending_repos`: trimmed top-10 All / top-5-per-language Mondays leaderboard; `total_score` is a composite, not a raw count.
- `events_total`: minutely estimates; post-2025-05-24 are lower bounds; non-push events collapse in 2026-03 → 2026-08.
- `repos`: GitHub API snapshot of the seed universe; ~24% of upstream rows were never refreshed; filter deleted repos for leaderboards.
- Raw `github_events`, `github_users`, and person-level aggregates are deliberately excluded. See `docs/caveats.md`.

## Marketing site

`site/src/sections/<folder>/App.jsx` holds nine original octascope sections rendered in this order: announcement, navigation, hero, use-cases, answers, architecture, resources, cta, footer. A nine-section capture was used only as a layout and motion reference; none of its copy, logos, portraits, links, or fonts are shipped. The page has its own indigo/teal system, a query-visual hero, six use-case cards, a Swiper carousel of real example answers with caveat notes, a local-execution explainer, honest documentation cards, and a CTA into the studio. All visuals are CSS/SVG authored for octascope; Inter is the only vendored font. Swiper is pinned to `^12.2.0`. The original capture specification remains in `plan.md` §4 for provenance and is explicitly superseded by the as-built note at the end of that file.

## License

MIT for code. Derived data files are ODC-BY 1.0 with attribution above and in the app footer.

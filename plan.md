# octascope — build plan

**One line:** A local-first, AI-native successor to OSSInsight ("Ask GitHub anything") that turns plain-English questions into DuckDB SQL over OSSInsight's released GitHub dataset — with a faithful, separately deployed rebuild of the 9-section Copy.ai marketing site alongside it in the same repo.

**Product codename:** `octascope` (repo: `RavaniRoshan/octascope`, public). Checked 2026-12-16: 0 GitHub repos named `octascope`, npm `octascope` is a 404, no product collision found. Re-check immediately before repo creation.

**Delivery model:** Each milestone ends with a green build, committed evidence, and a merged PR. Work happens in a git worktree of the new repo, never in `C:\Users\shiva` directly.

---

## 1. Why this product

- OSSInsight shut down on **2026-12-04**. Its API returns `410`, Data Explorer is retired, and widgets are frozen.
- On **2026-12-08** the dataset was released on Hugging Face under **ODC-BY 1.0** as four public datasets: `ossinsight/ossinsight-aggregates`, `ossinsight/github-repos`, `ossinsight/github-users`, `ossinsight/github-events`.
- There is no open-source successor product. The data is free, abundant, and awkward to query (huge tables, known gaps, stale aggregates), which is exactly where a schema-aware AI analytics studio adds value.
- Resource envelope: static hosting only, zero backend, zero database server, zero ETL service. Queries run in the visitor's browser (DuckDB-WASM); the LLM is bring-your-own-key or local Ollama.

**Strategy:** bundle a small, curated, verified seed of the data (fast, deterministic, works offline after load) and keep the query layer honest about what the full dataset does and does not cover. The agent is a SQL writer that validates and repairs against DuckDB, not a chatbot with free-form claims.

---

## 2. Dataset contract

### 2.1 Pinned revisions (Hugging Face `sha`, verified 2026-12-16)

| Dataset | Revision | Notes |
|---|---|---|
| `ossinsight/ossinsight-aggregates` | `9cdc02b723ae9e02f9cafcf866767cdb85c919d8` | 8.37 GB, 32 Parquet files + README |
| `ossinsight/github-repos` | `63ca9aec787ac1b4da38a6a5200fe45fa59e4a35` | 33.36 GB, 36 files; last refresh 2026-10-22 |
| `ossinsight/github-users` | `7a7bfb45be274a4a59ccbd1c5ba812623561f62a` | 2.7 GB, 228.7M accounts |
| `ossinsight/github-events` | `66f7b7304521b9d839f62a354b36e398fbe2b0a2` | 303.4 GB, 3,077 files, 12.23B rows |

All Parquet reads pin the revision: `https://huggingface.co/datasets/ossinsight/<dataset>/resolve/<sha>/<path>`. Never use `main` in shipped queries. Any dataset update re-runs the seed pipeline and is recorded in `studio/public/data/seed-manifest.json` and `docs/dataset.md`.

### 2.2 Tables in scope for v1

**Bundled seed** (built by `pipeline/build_seed.py` from pinned URLs; served from `studio/public/data/seed/`):

| Seed view | Source | Transformation |
|---|---|---|
| `events_total` | `mv_events_total` (1.26M rows, 2024-05-27 → 2026-12-02) | full copy |
| `repo_monthly_summary` | `mv_repo_monthly_summary` (179,930 rows, 0.8 MB, months `2011-02-01` → `2026-11-01`) | full copy; keep `month` as VARCHAR (document cast needed) |
| `collections` | `collections` (102 rows) | full copy |
| `collection_items` | `collection_items` | full copy |
| `trending_repos` | `mv_trending_repos` (15.4M rows, 241 MB) | trimmed leaderboard: drop `period=''` / `language=''` junk rows dated 2023-11-28 and drop `contributor_logins`; top 10 for `language='All'` for every `(dt, period)` plus top 5 per language for `past_week` on Mondays. ≈ 78k rows, ≈ 8.8k repos (measured). |
| `repos` | `github_repos` | dim table for the seed universe (collections ∪ monthly summary ∪ trimmed trending): `repo_id, repo_name, owner_login, description, primary_language, license, stars, forks, is_archived, is_fork, is_deleted, created_at, pushed_at` |
| `repo_topics` | `github_repo_topics` | topics for seed-universe repos, if pipeline cost is acceptable (optional, drop to backlog if slow) |

**Optional remote extras** (only if M0 gate passes; off by default, opt-in toggle in Settings → Data):
- `trending_repos_full` → `mv_trending_repos` at pinned revision (241 MB; measured remote one-day filter ≈ 9 s).
- `github_repos_remote` → `github_repos/*.parquet` at pinned revision (29 GB; row-group stats on sorted `repo_id` confirmed per file; must verify predicate pushdown in WASM before exposing).

**Explicitly out of v1 schema:** `github_events` raw tables (303 GB, infeasible in browser), `github_users` (person-level), and all person-level aggregates: `mv_repo_issue_creators`, `mv_repo_pull_request_creators`, `mv_repo_participants`, `mv_repo_daily_engagements`, `mv_repo_countries_*`, `mv_org_monthly_stars`, `mv_github_area_yearly`, `mv_repo_pr_commenter_countries`, `mv_repo_issues`, `mv_repo_pull_requests`, legacy `trending_repos`, `db_repos`/`js_framework_repos`/etc. No individual profiles, no contributor rankings. See §2.4.

### 2.3 Verified schema (DuckDB names and types)

- `collections(id, name, public, past_month_visits, created_at, updated_at, deleted_at)`
- `collection_items(id, collection_id, repo_name, repo_id, last_month_rank, last_2nd_month_rank, stars_total, pull_requests_total, issues_total, created_at, updated_at, deleted_at)`
- `mv_events_total(record_time TIMESTAMP, events_increment BIGINT, events_total BIGINT)` — minutely estimates; last total `12,248,722,654`
- `mv_repo_monthly_summary(repo_id, month VARCHAR, stars, pull_requests, pull_request_creators, issues, issue_creators)` — org/collection repos only
- `mv_trending_repos(dt TIMESTAMP, language VARCHAR, period VARCHAR, repo_id, stars, forks, pull_requests, pushes, total_score DOUBLE, contributor_logins)` — 15,385,212 rows, 1,180 snapshot days (2023-07-29 → 2026-11-03); language values: `All` + 41 languages + `''`; periods `past_24_hours`, `past_week`, `past_month`, `past_3_months` + `''`; junk rows dated 2023-11-28: 300 rows with `language=''`, 100 rows with `period=''` (the 100 are a subset); 140,394 distinct repos
- `github_repos(repo_id, repo_name, owner_id, owner_login, owner_is_org, description, primary_language, license, size, stars, forks, parent_repo_id, is_fork, is_archived, is_deleted, latest_released_at, pushed_at, created_at, updated_at, last_event_at, refreshed_at)` — 577.8M rows, 29 files `github_repos-0..28.parquet` sorted by `repo_id`
- `github_repo_languages(repo_id, language, size)`, `github_repo_topics(repo_id, topic)`

### 2.4 Data-quality guardrails (product behavior, not just docs)

Every seed table has a metadata entry in `studio/src/db/caveats.ts` (date range, coverage, known defects, badge text). The UI shows a caveat chip on any answer that touches the table, and the agent prompt carries the same notes. Rules:

1. **`repo_monthly_summary`** — never use `issues` (broken) or `pull_request_creators` (suspect) in prompts, gallery, or evals. `month` is VARCHAR; always `CAST(month AS DATE)`. Covers only `collection_items` repos and includes bots. State "coverage: collection repos only" on every answer.
2. **`trending_repos` (trimmed)** — matches the full table only for the configured top cutoffs. Metadata exposes `cutoff` (`rn<=10` for all-language picks, `rn<=5` on Mondays for per-language picks) so answers disclose it. `total_score` is OSSInsight's ranking composite, not a raw count; never relabel it as stars/forks/PRs sum.
3. **`events_total`** — minutely estimates. Events after 2025-05-24 are lower bounds; 2026-03 → 2026-08 non-push event types collapsed in raw events (totals still trend upward but are undercounts). Never present derived event totals as exact.
4. **`repos`** — snapshot of the repos dataset; 24% of rows never refreshed (zeros/empty strings are "unknown", not "none"), 21.1M rows are marked deleted, 89M rows have NULL `created_at`. Always filter `NOT is_deleted` for leaderboard-style answers unless the user asks about deleted repos.
5. **`collections` / `collection_items`** — 102 collections, 299 max items (MCP Clients). Respect `deleted_at IS NULL`. `past_month_visits` is a stale snapshot metric; do not present as live traffic.
6. **Privacy / ethics** — aggregate counts only. No user-level or contributor-level data in the seed or schema. Raw events and user tables are not exposed. GitHub ToS: only public dataset, no live scraping.
7. **Attribution** — visible in the studio footer, README, site footer note, and every export: "Data: OSSInsight (PingCAP), ODC-BY 1.0. Not affiliated with OSSInsight, PingCAP, or GitHub." Link to dataset pages and this plan's pinned revisions.

### 2.5 Feasibility evidence already collected (2026-12-16)

| Check | Result |
|---|---|
| HF direct file HEAD from browser-like origin | `200`, `access-control-allow-origin: *`, `application/octet-stream` |
| DuckDB (native) small remote queries | `events_total` 2.3 s; `mv_repo_monthly_summary` 2.1 s; `collections` 1.1 s |
| Remote one-day trending filter (241 MB file) | 8.9 s |
| Full 241 MB download on this machine | 277.8 s (~0.87 MB/s) — justifies trimming trending for the seed |
| Trimmed trending mart size | 78,159 rows / 8,796 repos (top-10 All all periods + top-5 langs `past_week` Mondays) |
| HF `datasets-server` `/rows` and `/filter` (OR-predicates) | Work; CORS reflects origin; occasional `503 the dataset index is loading` — needs retry/backoff; no `IN` syntax |
| LLM provider CORS preflight (OPTIONS) | OpenAI `200`, OpenRouter `204`, Anthropic `200` (needs `anthropic-dangerous-direct-browser-access`), Groq `204` — all allow browser origin |
| Font assets (no UA → 403; browser UA → 200) | Vendor with browser-like `User-Agent`; shared hashes across sections (Inter, ABC Medium, ABC Semibold) |
| Fonts in sections | `ABC` (600), `ABCRegular` (400), `ABC Normal` (500, 600), `Inter` (100–900 variable) |

---

## 3. Product specification — octascope studio (`studio/`)

### 3.1 User journey

1. Land on `studio/` (or arrive from marketing site via "Open the app" link). Empty state shows the ask box, 6–8 example question chips, and a note: "Runs in your browser on the OSSInsight dataset."
2. Click an example chip (no key needed) **or** type a question. Gallery chips run their bundled golden SQL immediately. Typed questions require an LLM key unless a matching gallery question exists.
3. With a key: agent receives the question + compact schema + caveats, streams a SQL proposal, then the app validates and executes it in DuckDB-WASM.
4. On error: error text + failing SQL + schema go back to the model for up to 2 repair attempts. Each attempt is visible in a collapsible "Agent trace" panel.
5. Result renders as table (default), chart (auto-selected or user-switched), and a 2–4 sentence narrative grounded in the returned rows. Caveat chips appear based on tables touched.
6. User can edit SQL (CodeMirror) and re-run, switch chart type, copy SQL, download CSV, copy a share link (hash-encoded question/SQL, no data sent anywhere), or ask a follow-up.
7. "Zero-key visitor" path: the gallery answers are computed live through bundled SQL; the precomputed gallery is the front door and the deterministic test bed.

### 3.2 Agent loop (`studio/src/agent/`)

- **Provider abstraction** (`provider.ts`): OpenAI-compatible `/chat/completions` (streaming SSE) with `baseUrl`, `apiKey`, `model`. Presets:
  - OpenAI (`https://api.openai.com/v1`)
  - OpenRouter (`https://openrouter.ai/api/v1`)
  - Groq (`https://api.groq.com/openai/v1`)
  - Anthropic native (`https://api.anthropic.com/v1/messages`, header `anthropic-dangerous-direct-browser-access: true`) — adapter with the same interface
  - Ollama (`http://localhost:11434/v1`, key `ollama`, model list via `/api/tags` when reachable)
- **Key handling:** stored in `localStorage` under `octascope.settings.v1` only after an explicit "Remember on this device" toggle; otherwise `sessionStorage`. Never logged, never sent anywhere except the chosen provider. UI copy states this plainly.
- **Prompt** (`prompts.ts`): system prompt = role + DuckDB dialect rules + seed schema (column names/types + 2 lines per table + caveats) + few-shot examples from evals + rules ("single SELECT/WITH only", "limit result rows to 500 unless user asks for more", "never use forbidden columns", "use explicit CAST for month", "if data cannot answer, say so"). Temperature low (0.1) for SQL; separate call (or continuation) for narrative at 0.2.
- **SQL guard** (`guard.ts`): before execution normalize and reject if: not a single statement (no `;` except trailing), doesn't start with `SELECT`/`WITH`, contains any of `ATTACH|DETACH|COPY|EXPORT|IMPORT|INSTALL|LOAD|PRAGMA|SET|CREATE|DROP|ALTER|DELETE|UPDATE|INSERT|CALL|CHECKPOINT|VACUUM|TRUNCATE|read_csv|read_json|read_text|read_blob|glob|httpfs secret` (case-insensitive, word-bounded, outside string literals is not attempted — pessimistic rejection is fine). Execution uses a read-only connection (`access_mode: 'READ_ONLY'` where supported) and views only over `data/seed` via `read_parquet('data/seed/...')`; relative paths resolve against the app base so no arbitrary URL table functions can be abused. Note: DuckDB-WASM file access is limited to registered files / fetch anyway.
- **Runner in worker** (`db/worker.ts`): messages `init`, `run`, `cancel`, `reset`. `run` sets a 20 s timeout (worker interrupt), caps returned rows at 1,000 for display (SQL gets a wrapping `SELECT * FROM (<sql>) LIMIT 1001` guard if no LIMIT present; if 1001 returned, flag truncation), converts Arrow to JS columns, measures `elapsedMs`.
- **Repair:** up to 2 retries; each retry prompt includes original SQL, error message, and "fix the SQL; return SQL only". Track attempt count and final validity for evals.
- **Narrative:** produced only from actual columns/rows (first 20 rows + row count); if the model adds numbers not in the result, that is an eval failure category ("unsupported number"). If no rows, deterministic "No rows matched" message.
- **Chart selection** (`chartSpec.ts`, deterministic in code): date/timestamp column + numeric → line; categorical (≤ 30 distinct) + numeric → bar (horizontal if category labels long); 2 numeric only → scatter; else table. User can override type in the result toolbar.

### 3.3 UI screens and components

Single-page, hash-routed (`#/`, `#/q/<base64url>` for share links, `#/settings`), light theme, Inter, restrained accent `#693edf` to visually rhyme with the marketing site without copying its layout.

- **Header:** octascope wordmark, "How it works" link, Gallery button, Settings (provider/model), GitHub link.
- **Ask bar:** textarea with Cmd/Ctrl+Enter submit, send/cancel button, "SQL only" vs "Explain" mode toggle (default Explain), example chips below.
- **Agent trace:** collapsible steps (SQL drafted → validating → executed in X ms → repaired 1/2), error messages verbatim.
- **SQL editor:** CodeMirror 6 with SQL highlighting, Run button, "Reset to agent SQL".
- **Results:** table (virtualized not needed at 1k rows; sticky header, right-aligned numerics, CSV button, copy), chart panel (ECharts tree-shaken: bar/line/pie/scatter; lazy-loaded chunk), narrative block with caveat chips.
- **Gallery:** 10 curated question cards (each has golden SQL + author-written 1-line "what you'll learn"); clicking runs the SQL locally, zero key required. Gallery questions are distinct from eval questions or explicitly flagged.
- **History drawer:** last 25 questions in `localStorage`, click to restore, clear all.
- **Settings:** provider preset, base URL, model, key, remember toggle, "Include full remote tables" toggle (disabled if M0 gate failed), data attribution + revision.
- **Footer:** attribution, licenses, link back to marketing site.

No accounts, no server, no analytics, no cookies. Responsive down to 380 px. Keyboard accessible (focus visible, dialog focus trap, ARIA labels); respects `prefers-reduced-motion` for transitions.

### 3.4 Stack and repo layout

```
octascope/
├─ plan.md  README.md  LICENSE  package.json (npm workspaces: site, studio)  .gitignore
├─ .github/workflows/ci.yml  deploy.yml
├─ site/                      # marketing rebuild (Vite + React, JSX) — §4
├─ studio/                    # product (Vite + React + TypeScript)
│  ├─ index.html  package.json  vite.config.ts  tsconfig.json
│  ├─ public/data/seed/*.parquet  seed-manifest.json
│  ├─ public/duckdb/          # copied wasm/worker from node_modules at build
│  └─ src/
│     ├─ main.tsx App.tsx styles.css
│     ├─ db/{worker.ts,duckdb.ts,guard.ts,schema.ts,caveats.ts}
│     ├─ agent/{provider.ts,prompts.ts,loop.ts,chartSpec.ts}
│     ├─ components/{AskBar,SqlEditor,ResultsTable,ChartView,Narrative,CaveatChip,Gallery,HistoryDrawer,SettingsDialog,ShareBar}.tsx
│     ├─ lib/{share.ts,csv.ts,storage.ts,format.ts}
│     └─ gallery/questions.ts
├─ pipeline/                  # uv + Python: build_seed.py, verify_seed.py, pyproject.toml
├─ evals/                     # questions.jsonl, run_eval.mjs, check_golden_sql.py, results/
└─ docs/{dataset.md,caveats.md,eval-report.md}
```

Dependencies (studio): `react`, `react-dom`, `@duckdb/duckdb-wasm`, `apache-arrow`, `echarts`, `codemirror`, `@codemirror/lang-sql`, `@codemirror/view`, `@codemirror/state`. Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@playwright/test` (or reuse site's Playwright). No UI kit, no Tailwind, no state library, no router library. Marketing site deps: `react`, `react-dom`, `swiper@^11.2.10`, `lottie-web@^5.13.0`, `vite`, `@vitejs/plugin-react`.

DuckDB-WASM bundling: import `duckdb-browser-eh` worker + wasm via `?url` in `db/duckdb.ts`, copy wasm/worker to `public/duckdb/` in build, set `optimizeDeps.exclude: ['@duckdb/duckdb-wasm']`. Single-threaded bundle (no COOP/COEP requirement on Pages). Queries hit `read_parquet('${BASE}data/seed/<file>.parquet')` or registered buffers.

### 3.5 Seed pipeline (`pipeline/build_seed.py`)

1. Read pinned revision URLs for `ossinsight-aggregates` and `ossinsight/github-repos`.
2. Copy/excerpt tables per §2.2. Trending trim SQL is the measured window query (partition by `dt, language, period` order by `total_score DESC`, tiebreak `repo_id`; exclude `period=''` and `language=''`, drop `contributor_logins`).
3. Build `repos` dim for the union of `repo_id`s from `collection_items`, `repo_monthly_summary`, trimmed `trending_repos`: preferred path = single local DuckDB scan of pinned `github_repos-*.parquet` with semi-join predicate pushed to sorted `repo_id` row groups (projection: 14 columns); fallback = batched `datasets-server` `/filter` with `OR`-joined `"repo_id"=…` predicates, 25 ids per request, retry on 503. Record method, row counts, file sizes, sha256, and source revisions in `seed-manifest.json`.
4. Optional: topics via local DuckDB scan of `github_repo_topics` filtered by seed repo ids.
5. `verify_seed.py`: asserts row counts, min/max dates, cutoff counts, no `contributor_logins` column, no forbidden columns, and golden sanity checks (e.g., 2024 stars for top repos, events_total max = 12,248,722,654).
6. Output must stay ≤ 35 MB total. Seed Parquet files are committed to the repo (ODC-BY; attribution in README/docs) so Pages deploys need no build-time data access. Re-run script is documented for dataset updates.

### 3.6 Eval harness (`evals/`)

- **Set:** 40 questions in `questions.jsonl`: `{id, question, category, golden_sql, expected_columns, order_sensitive, notes}`. Categories: trending/ranking (10), monthly star/PR growth (10), collections (6), repo metadata/topics (6), event volume (4), caveat-sensitive (4: e.g., deleted-repo filter, month cast, top-cutoff disclosure, lower-bound phrasing).
- **Golden SQL verification (no LLM, runs in CI):** every `golden_sql` executes against the seed DB via Python DuckDB or `@duckdb/node-api`; expected columns checked.
- **LLM eval (`run_eval.mjs --provider … --model …`):** for each question run the agent loop (generate + guard + execute + ≤2 repairs) against the seed DB using the real prompts. Compare normalized result sets (column-name-insensitive set/multiset compare, numeric tolerance 1e-6, row order ignored unless `order_sensitive`).
- **Metrics published in README and `docs/eval-report.md`:** execution accuracy (pass/total), first-try valid SQL rate, repair success rate, unsafe-SQL rejection count (must be 0 executed), median/p90 generation latency, median SQL execution time, average LLM calls. Each result file stores git sha, dataset revisions, provider, model, prompt version, timestamp. No cherry-picking: publish every run, including failures.
- **Gallery split:** gallery questions may overlap eval categories but the README reports accuracy on the full 40-question set, not on gallery questions alone.

---

## 4. Marketing site specification (`site/`)

Faithful rebuild of 9 captured Copy.ai sections in React. **Do not adapt branding, copy, links, logos, or fonts unless the user explicitly asks.** Copy.ai-named links/copy stay exactly as captured; every one of them is a public-launch gate item (§4.9).

### 4.1 Source captures

Base URL: `https://assets.21st.dev/sites-v1/published/70beb282e200f108f61d81f0989421e68f78005142932cea144c6137ab3aa97e/`
Each section: `NN-section/source.zip`, `NN-section/original.png`, `NN-section/preview.html` for `NN` = `01`…`09`. ZIPs are downloaded and extracted at `C:\Users\shiva\AppData\Local\Temp\opencode\copy-sections\01-section` … `09-section`; each contains `src/section/App.jsx`, `main.jsx`, `style.css` (plus `menu-data.json` for 02). Original screenshots are alongside as `NN-section-original.png`.

### 4.2 Nine sections — order, folders, wrappers

| # | ZIP | Folder `site/src/sections/<folder>/` | Wrapper `id` and `class` | Screenshot size | Key content |
|---|---|---|---|---|---|
| 1 | `01-section` | `benchmark-report` | `benchmark-report-root` | 1440×48 | `#171717` announcement bar, blurred SVG bg, "🎉 The 2026 Benchmarks Report is Finally Here! 🎉", arrow tile hover shift 2 px |
| 2 | `main-navigation` | `main-navigation` | `main-navigation-root` | 1440×88 | 88 px sticky white nav (80 px ≤ 991 px), `logo.svg` 100×30, 4 mega-menus from `menu-data.json` (Platform, Use cases, Resources, GTM AI), purple "Get a Demo" `#693edf`, burger + Escape/ArrowDown keyboard handling |
| 3 | `gtm-platform` | `gtm-platform` | `gtm-platform-root` | 1440×818 | `max-width:1398px`, borders `#e4edf1`, bg `#f6fafb`, "Goodbye AI Copilots / Goodbye Point Solutions", H1 "GTM Platform" 88 px ABC, hero graph AVIFs, email form card, mobile logo marquee (`@keyframes marquee`, 30 s linear infinite), "Trusted by 17 million users" |
| 4 | `gtm-ai-playbook-use-cases` | `gtm-ai-playbook-use-cases` | `gtm-ai-playbook-use-cases-root` | 1440×983 | `.playbook` with `dots.svg` bg, 3-column cards, 6 use-case cards with sales/operations/marketing tag SVGs, "Get Demo" / "Learn more" |
| 5 | `customer-testimonial` | `customer-testimonial` | `customer-testimonial-root` | 1440×825 | Swiper carousel, 3 testimonials (Jean English/Juniper, Roman Olney/Lenovo, Ashley Levesque/Demio), 10 s autoplay, progress bullets; imports `swiper/bundle`, `swiper/css`, `./style.css`; contains `#root` selector |
| 6 | `platform-architecture` | `platform-architecture` | `platform-architecture-root` | 1440×1154 | Anti-point-solution architecture, purple panel (`#693edf`, `#4f1bb7`, `#3b0d96`, `#4514a6`, `#29007a`), 7 feature tiles, integrations/security images, OpenAI/Anthropic/Gemini/Perplexity logos |
| 7 | `gtm-ai-strategy-resources` | `gtm-ai-strategy-resources` | `gtm-ai-strategy-resources-root` | 1440×786 | 4 resource cards, 3-up desktop carousel with drag/arrows/infinite wrap, IntersectionObserver `.reveal`, breakpoints 992/768 |
| 8 | `demo-call-to-action` | `demo-call-to-action` | `demo-call-to-action-root` | 1408×488 (capture quirk; verify at 1440 and 1408) | Dark `#171717` CTA, Lottie via `lottie.loadAnimation` from remote `cta.json`, mobile SVG fallback, three-row rolling "Get a demo" hover button, `@keyframes button-appear` |
| 9 | `footer` | `footer` | `footer-root` | 1440×1067 | 4 link columns (Platform, Use Cases, Resources, Other pages), dark bottom bar, logo, social icons, legal links |

Render order (must be exactly this, top to bottom): `benchmark-report-root` → `main-navigation-root` → `gtm-platform-root` → `gtm-ai-playbook-use-cases-root` → `customer-testimonial-root` → `platform-architecture-root` → `gtm-ai-strategy-resources-root` → `demo-call-to-action-root` → `footer-root`.

### 4.3 `site/src/App.jsx` render contract

```jsx
import BenchmarkReport from "./sections/benchmark-report/App.jsx";
import MainNavigation from "./sections/main-navigation/App.jsx";
import GtmPlatform from "./sections/gtm-platform/App.jsx";
import GtmAiPlaybookUseCases from "./sections/gtm-ai-playbook-use-cases/App.jsx";
import CustomerTestimonial from "./sections/customer-testimonial/App.jsx";
import PlatformArchitecture from "./sections/platform-architecture/App.jsx";
import GtmAiStrategyResources from "./sections/gtm-ai-strategy-resources/App.jsx";
import DemoCallToAction from "./sections/demo-call-to-action/App.jsx";
import Footer from "./sections/footer/App.jsx";

export default function App() {
  return (
    <>
      <div id="benchmark-report-root" className="benchmark-report-root"><BenchmarkReport /></div>
      <div id="main-navigation-root" className="main-navigation-root"><MainNavigation /></div>
      <div id="gtm-platform-root" className="gtm-platform-root"><GtmPlatform /></div>
      <div id="gtm-ai-playbook-use-cases-root" className="gtm-ai-playbook-use-cases-root"><GtmAiPlaybookUseCases /></div>
      <div id="customer-testimonial-root" className="customer-testimonial-root"><CustomerTestimonial /></div>
      <div id="platform-architecture-root" className="platform-architecture-root"><PlatformArchitecture /></div>
      <div id="gtm-ai-strategy-resources-root" className="gtm-ai-strategy-resources-root"><GtmAiStrategyResources /></div>
      <div id="demo-call-to-action-root" className="demo-call-to-action-root"><DemoCallToAction /></div>
      <div id="footer-root" className="footer-root"><Footer /></div>
    </>
  );
}
```

Each `App.jsx` keeps its own `import "./style.css"` (and `swiper/css` in 05). Wrapper elements are listed above with both `id` and `class` equal to `<folder>-root`.

### 4.4 Section copy and stylesheet rules (steps restated, binding)

1. **Download** each section ZIP and screenshot (`source.zip`, `original.png`, `preview.html`) from the URLs in §4.1.
2. **Scaffold** `site/` as a Vite + React project. Create `site/src/sections/<folder>/` for all nine folders (§4.2).
3. **Copy** every file under each ZIP's `src/section/` into `site/src/sections/<folder>/`. Do not copy the Vite scaffold (`index.html`, `main.jsx` at project root, scaffold `package.json`, scaffold CSS). Copy bytes intact; do not retype emoji or Unicode text.
4. **Install missing npm packages** referenced by the copied files: `swiper@^11.2.10` (05), `lottie-web@^5.13.0` (08). Nothing else is needed by the sections themselves (no Tailwind/shadcn/TanStack Query despite what a scaffold `package.json` lists).
5. **Scope every section stylesheet** `style.css`:
   - Keep `@font-face` and `@keyframes` at top level. Prefix every `@keyframes` name with the folder name and update every `animation` / `animation-name` use: 03 `marquee` → `gtm-platform-marquee`; 08 `button-appear` → `demo-call-to-action-button-appear`. Keyframe definitions are renamed to `gtm-platform-marquee` / `demo-call-to-action-button-appear`.
   - Wrap everything else in `@scope (.<folder>-root) { … }`.
   - Inside the scope, convert `html`, `body`, `:root` selectors to `:scope`. Also convert 05's `#root` selector to `:scope` (leftover Vite root rule; scoping it to the wrapper is what the capture intends).
   - Verify with a checker script (`site/scripts/check-scope.mjs`): each `style.css` has exactly one top-level `@scope` block per root plus top-level `@font-face`/`@keyframes`; no unprefixed keyframe names; no `html`/`body`/`:root`/`#root` selectors inside the scope.
6. **Isolate and restore defaults:**
   - Each wrapper rule sets `isolation: isolate` so negative `z-index` layers inside stay above the wrapper background. Global wrapper CSS lives in `site/src/index.css`.
   - `#main-navigation-root.main-navigation-root` also gets `position: sticky; top: 0; z-index: 100;` — because the wrapper only wraps the nav's own height, an inner sticky nav cannot stick past it; making the wrapper sticky preserves the captured sticky behavior when stacked over the later sections.
   - Browser defaults stripped by Tailwind/Preflight resets are restored inside wrappers via `site/src/reset-restore.css` in `@layer reset-restore` (layered so every unlayered section rule wins). Scope the rules with `:where(.<folder>-root)` per wrapper or apply inside `@scope (.<folder>-root)` blocks: `h1`–`h6` font-size/weight/margin, `p` margin, `ul`/`ol` list-style-type + padding-left, `a` color/underline, `img`/`video` `max-width: 100%` + `height: auto`, `button`/`input`/`select`/`textarea` font/color, `strong`/`b`, `em`/`i`, `code`/`pre` font, `table` border/spacing, `hr`, `svg` display, `blockquote`/`figure` margins. Do not restore anything that contradicts the section CSS; section CSS must win wherever it speaks.
7. **Render** the nine sections in the mandated order inside their wrappers (§4.3), from `src/sections/<folder>/App.jsx`.
8. **Verify visually** at 1440 px against each `original.png` side by side, section by section; fix every difference (layout, spacing, font, color, image, z-index, overflow) and repeat until clean. Then check responsive breakpoints and motion (§4.7).

**`?raw` imports rule:** none of the 9 sections import with `?raw` today. If any copied file does, Vite resolves `?raw` natively to a string module (works for `.svg`, `.txt`, `.css`, `.html`); if a file type is not plain text or a non-Vite bundler is ever used, replace it with a JS string module (`export default \`…\``) or configure a raw/source loader. Record any occurrence in `site/README.md`.

**TypeScript / Next.js note (not used here):** chosen stack is Vite + React with JSX for `site/`, so `allowJs`/rename-to-`.tsx` is not needed. If `site/` is ever ported to Next.js, add `"use client"` at the top of every section `App.jsx` that touches `window`/`document` (02 navigation effects, 07 IntersectionObserver, 08 Lottie) and load it with `next/dynamic` and `ssr: false`.

### 4.5 Assets — vendor locally, keep bytes exact

- All 62 asset URLs in the nine sections point at `https://assets.21st.dev/42nd/studio/<id>/assets/<name>` (fonts, logos, AVIF/PNG/JPEG/SVG images, Lottie `cta.json`, `top-banner-blur.svg`, `dots.svg`). No local assets exist in `src/section`. Downloads were verified working: fonts need a browser-like `User-Agent` (plain urllib got 403; a UA header got 200), file sizes 47–66 KB each. Deduplicate by content hash: Inter variable (`c940764593d0`, 48,432 B, 6 references), ABC Normal Medium (`35b207e376c3`, 65,284 B), ABC Normal Semibold (`8dfb0f0b5b5b`, 65,640 B), ABCRegular (`eef43997bd33`, 47,552 B).
- **Decision:** vendor every asset under `site/public/assets/vendor/<name>` (content-deduplicated, same bytes) via `site/scripts/vendor-assets.mjs`, which scans `src/sections/**/*.{jsx,js,css,json,svg}` for `https://assets.21st.dev/…` URLs, downloads with a browser UA, writes files + `assets.manifest.json` (original URL → local file, sha256, bytes, referrers), and scans downloaded JSON/SVG/CSS for nested URLs (Lottie images/fonts) to vendor and rewrite those too. Missing/failing assets are reported and stop the run — never substitute or invent an asset. If a URL cannot be fetched, ask the user for the asset/ZIP.
- **URL rewriting at dev and build:** `site/vite.config.ts` includes a small `localize-assets` plugin that replaces each manifest URL in served/transformed `.jsx/.js/.css/.json/.svg` with `${base}assets/vendor/<file>` (dev base `/`, build base `/octascope/`). Source files therefore keep the captured reference structure while running fully local. `cta.json` and any other runtime-fetched JSON go through the same rewrite. No 21st.dev request at runtime; zero network dependencies beyond the site's own origin.
- **Fonts:** the `@font-face` blocks stay top-level in each section stylesheet; their `src` URLs are rewritten by the plugin. Font-family names (`ABC`, `ABCRegular`, `ABC Normal`, `Inter`) and weights stay exactly as captured.

### 4.6 Motion and interaction checklist (must match preview behavior)

- **01 benchmark bar:** link hover/focus visible; arrow tile shifts 2 px on hover; blurred background renders (no missing image).
- **02 navigation:** all 4 mega-menus open on hover/click, close on outside click/Escape, ArrowDown moves into menu; links and SVG icons from `menu-data.json` render; mobile burger ≤ 991 px opens/closes panel; sticky over subsequent sections; "Get a Demo" `#693edf` button.
- **03 platform:** hero graph AVIF layers composed correctly; email form card renders and validates as captured; mobile logo marquee animates (`gtm-platform-marquee`); desktop static logo row; 1398 px max-width and `#f6fafb`/`#e4edf1` palette.
- **04 playbook:** `dots.svg` background tiles; 3-column → 2-column → 1-column breakpoints; 6 cards with tag SVGs and CTAs; link hovers.
- **05 testimonial:** Swiper autoplays every 10 s, progress bullets animate/sync, drag/swipe and arrow/keyboard navigation work; all 3 slides with logos and portraits local; no layout shift when images load (verify heights).
- **06 architecture:** purple panel gradient/layers and 7 tiles; integration/security imagery; LLM logos; negative z-index layers stay inside wrapper (isolation check); stacked mobile layout.
- **07 resources:** desktop 3-up carousel: arrows, drag, infinite wrap; `.reveal` IntersectionObserver reveals cards; keyboard focus ring visible; breakpoints 992/768.
- **08 demo CTA:** Lottie animation plays (local `cta.json`); mobile SVG fallback ≤ breakpoint; rolling 3-row "Get a demo" button on hover; `button-appear` animation runs (`demo-call-to-action-button-appear`); dark `#171717` panel.
- **09 footer:** 4 columns, social icons, legal links, dark bar, hover styles; no horizontal overflow at any width.

### 4.7 Visual parity verification loop

1. Start `site` dev server; open in Chromium at 1440 px width (screenshots' width; 08's original is 1408 px so compare it at 1440 and at 1408-for-08).
2. `site/scripts/verify-sections.mjs` (Playwright, chromium, deviceScaleFactor 1): waits for fonts + images (`document.fonts.ready`, all `img.complete`), triggers reveal animations, screenshots each `#<folder>-root` wrapper to `site/verify/out/<folder>.png` at 1440 px, and again at 991, 768, 480 px for responsive checks.
3. Compare side by side against `site/verify/original/<NN>-original.png`: overlay/diff (pixelmatch optional, manual visual check mandatory). Iterate until layout, spacing, typography, colors, images, borders, and stacking match. Also verify zero console errors and zero failed requests to non-local origins.
4. Functional pass through §4.6 interactions (scripted where deterministic, manual for hover/Lottie/Swiper).
5. Record final screenshots in the PR and keep `site/verify/out/` out of git (`.gitignore`) unless small enough to attach as artifacts.

### 4.8 Marketing "Open the app" bridge

The captured sections' own links stay untouched. The octascope studio link is not injected into captured copy; the Pages deployment's root `404.html`/`index.html` is only the captured page, and the studio is reached at `/app/`. If the user later wants a visible entry point on the marketing page, that is a branding/structure change under the launch gate below.

### 4.9 Public-launch gate (must be decided by user before public launch)

- Copy.ai name, logos, testimonial portraits/names, customer logos, `copy.ai` link targets, and ABC Normal/ABC fonts are Copy.ai brand assets captured from a public site. Local rebuild for development is fine; public launch needs an explicit choice: (a) keep as-is with attribution, (b) rebrand/rewrite copy, links, logos, and swap fonts (e.g., Inter only) to octascope. Do not make that call unilaterally; do not alter captured sections until told.

---

## 5. Deployment and CI

- **Hosting:** GitHub Pages, repo `RavaniRoshan/octascope`, project-site base `/octascope/`.
  - Marketing site → `https://RavaniRoshan.github.io/octascope/` (`site/` build with `base: '/octascope/'`).
  - Studio → `https://RavaniRoshan.github.io/octascope/app/` (`studio/` build with `base: '/octascope/app/'`, hash routing, seed files under `/octascope/app/data/seed/`).
- **Workflow `.github/workflows/deploy.yml`** (on push to `main`): install Node 24, `npm ci` at root; run `npm run build` (builds `site` and `studio`); run scope checker, asset manifest check (no remote 21st.dev URLs in `site/dist`), unit tests, golden SQL check; assemble `_site/` = `site/dist/*` + `studio/dist/*` under `_site/app/`; configure-pages → upload-pages-artifact → deploy-pages. Add `_site/.nojekyll`.
- **CI `.github/workflows/ci.yml`** (on PR): typecheck, unit tests, build, scope check, golden SQL check against committed seed, Playwright smoke (studio loads seed, gallery question returns rows; site renders 9 wrappers with zero console errors). LLM evals are manual/local (need a key), results committed.
- No secrets required for build or deploy. No server, no functions, no database.

---

## 6. Milestones

| Milestone | Deliverables | Acceptance gate |
|---|---|---|
| **M0 Feasibility spike & scaffolds** | Repo skeleton per §3.4; `studio/` Vite+TS scaffold booting DuckDB-WASM worker; `site/` Vite scaffold; `vendor-assets.mjs` + all assets local; scope-css script on one section; Pages placeholder deploy; browser checks: remote pinned Parquet read via DuckDB-WASM, `datasets-server` filter from browser, LLM preset call from browser using a test key or documented preflight | G0: studio executes a bundled parquet query and one remote pinned query in headless Chromium; decision recorded on remote extras; Pages URL serves both placeholder apps; zero 404s on site |
| **M1 Marketing site parity** | All 9 sections copied, scoped, rendered in order; reset-restore layer; sticky nav wrapper; all interactivity/motion per §4.6; verification screenshots 1440 + breakpoints | Visual parity confirmed section by section; no console errors; no non-local requests; scope checker green |
| **M2 Seed data + SQL runner** | `pipeline/build_seed.py` + `verify_seed.py`; seed committed + manifest; schema/caveats module; guard; worker runner with timeout/row cap; CodeMirror SQL editor; results table, CSV, copy SQL; gallery data model with first 4 gallery questions; sample chips (keyless run) | Seed ≤ 35 MB; `verify_seed.py` green; guard unit tests green; 4 gallery questions execute in browser with expected rows; malicious/unsupported SQL rejected |
| **M3 Agent + BYOK + charts + narrative** | Providers/presets + settings + key storage; prompts with schema/caveats/few-shots; generate → guard → execute → repair loop; agent trace UI; ECharts chart selection; narrative; share links; history; all 10 gallery questions; cancel; error/empty states | Manual end-to-end run on OpenAI-compatible provider and Ollama (if locally available): 5 varied questions answered with visible SQL, chart, narrative, caveats; repair path demonstrated on an induced error; zero-key gallery fully functional; key never appears in logs or URLs |
| **M4 Evals + hardening** | 40-question eval set; golden SQL CI check; `run_eval.mjs`; published results table in README + `docs/eval-report.md`; remote extras if G0 passed; a11y pass (keyboard, focus, labels, contrast); mobile pass; `prefers-reduced-motion`; bundle check; unit tests for guard/share/csv/chartSpec | Golden SQL 40/40 green in CI; at least one full LLM eval run recorded with real numbers (≥ 60% execution accuracy is the minimum bar to ship; iterate prompt/few-shots until met or document gap honestly); no critical a11y issues; studio usable at 380 px |
| **M5 Launch readiness** | README (what/why, live URLs, screenshots, eval numbers, data attribution, licenses, BYOK setup, local dev); `docs/dataset.md`, `docs/caveats.md`; branding launch-gate note; final PR review; merge `feat/v1` → `main`; Pages live; tag `v1.0.0` | Both URLs live; studio works from a fresh browser profile (zero-key gallery, then with user-supplied key); CI green on `main`; all §7 items verified |

---

## 7. Test plan and definition of done

- **Unit (Vitest):** SQL guard allow/deny table (20+ malicious strings: multi-statement, `ATTACH`, `COPY … TO`, `read_csv('http…')`, `PRAGMA`, comment-obfuscated keywords, trailing semicolons); share encode/decode round-trip; CSV escaping; result-shape → chart type mapping; caveat selection by referenced tables; month parsing/formatting.
- **Data checks (CI, Python):** `verify_seed.py`; golden SQL execution for all 40 evals; expected-value spot checks (events_total max, collection count 102, trending cutoff counts, no forbidden columns).
- **Browser E2E (Playwright):** studio loads, DuckDB initializes, gallery question runs and renders table + caveat; share link restores question; settings save/clear key; blocked SQL shows guard message without executing; site has 9 wrappers in order, every wrapper has non-zero height, fonts loaded, no console errors, no external requests, nav menu opens, Swiper advances.
- **LLM eval:** §3.6, recorded per run.
- **Manual visual parity:** §4.7 for the marketing site.
- **Definition of done:** `main` is green; Pages deployment live at both URLs; a new visitor can go from marketing page → studio → run a keyless gallery question → add a BYOK key → ask a novel question → see SQL, table/CSV, chart, narrative, and caveat chips; README states exact eval numbers and known limits (seed coverage, trimmed trending cutoffs, remote extras status, raw events excluded); attribution and ODC-BY notice visible in app and README.

---

## 8. Risks, non-goals, post-v1 backlog

**Risks and mitigations**

| Risk | Mitigation |
|---|---|
| Browser DuckDB `httpfs` or Range requests fail on Pages | Seed-first architecture: v1 works entirely from bundled parquet; remote extras are opt-in and gated at M0 |
| HF datasets-server 503 on filter | Retry/backoff in pipeline only (build-time), never in runtime path; pin revisions |
| Agent writes plausible-but-wrong SQL | Guard + execute + repair against real DuckDB, low temperature, evals with published numbers, caveat chips, narrative grounded in rows |
| Ambiguous questions on a trimmed seed ("top repos in Rust last week") | `trending_repos` metadata exposes cutoffs and the prompt states the limitation; agent replies with the available leaderboard + disclosure; remote extras toggle if available |
| Seed size bloats Pages artifact | ≤ 35 MB budget enforced in `verify_seed.py`; events_total fallback: sample/downsample if > 15 MB (decide in M2, document) |
| Font licensing / Copy.ai branding at public launch | §4.9 gate; keep local rebuild unmodified until user decides |
| User key handling concerns | BYOK explicitly browser-only, optional remember toggle, no logging/telemetry, README privacy note |
| Dataset updates drift | Pinned revisions everywhere; update = re-run pipeline + evals + record new shas |

**Non-goals for v1:** raw GitHub events querying, user-level data, chart exports (PNG), multi-turn conversational memory beyond follow-up context in the same session, query federation across arbitrary URLs, accounts/sync, server API, scheduled alerts, mobile native apps, non-English UI, custom LLM fine-tuning.

**Post-v1 backlog:** monthly snapshot refresh automation against HF; `github_repo_languages` language share queries; optional remote `github_repos` repo lookup by name; DuckDB-WASM httpfs extension for full trending; PNG chart export; "explain this SQL" toggle; embedding-based question routing; sharing galleries via URL; dark mode; prompt caching for providers that support it; additional golden questions; rebranded marketing site if approved at §4.9.

---

## 9. Git and worktree execution plan

1. **Identity:** check `gh api user --jq '.login, .id'`; set repo-local `git config user.name "RavaniRoshan"` and `user.email "<id>+RavaniRoshan@users.noreply.github.com"` unless the user supplies another identity.
2. **Initial repo** at `C:\Users\shiva\projects\octascope`: `git init -b main`; add `plan.md` (this file), `README.md` stub, `LICENSE` (MIT for code; data ODC-BY attribution in README), `.gitignore` (`node_modules`, `dist`, `site/verify/out`, `.env*`, Playwright output); commit `docs: initial plan`; `gh repo create RavaniRoshan/octascope --public --source . --remote origin --push`.
3. **Worktree:** `git worktree add C:\Users\shiva\projects\octascope-wt\v1 -b feat/v1 main`; all build work happens there. Main worktree remains clean at `main` (it's also the Pages deploy branch).
4. **Flow:** per milestone, commit(s) with conventional messages (`feat(studio): …`, `feat(site): …`, `chore: …`), push `feat/v1`, open a draft PR after M0 (`gh pr create --draft --fill`), update PR body with screenshots + eval numbers. Merge milestones to `main` via the PR once the milestone gate is met; Pages auto-deploys on merge. Final merge after M5.
5. **Evidence discipline:** no completion claim without the gate evidence (screenshots, command outputs, eval files) attached in the PR or README.

---

## 10. Immediate next steps after approval

1. Re-verify `octascope` name availability (GitHub + npm) and `gh auth status`; set identity; create `C:\Users\shiva\projects\octascope`; commit plan; create public repo; add worktree `octascope-wt\v1`.
2. M0: scaffold `site/` and `studio/`; vendor assets; prototype DuckDB-WASM worker + remote pinned read; confirm Pages deploy path.
3. Proceed through M1 → M5 as gated above.

---

## 11. As-built override — landing page (user decision, 2026-12-17)

The nine-section capture in §4 was supplied as a **design reference**, not as the product's landing page. The user clarified that the deliverable is octascope's own site. This section supersedes §4.4–4.9.

- `site/src/sections/` now holds nine original sections in order: `announcement`, `navigation`, `hero`, `use-cases`, `answers`, `architecture`, `resources`, `cta`, `footer`.
- Copy, brand mark, visuals, links, and motion are authored for octascope. No Copy.ai text, logo, portrait, link, or licensed ABC font ships; the only vendored font is open-source Inter.
- The reference contributes only the section rhythm and interaction ideas: announcement strip, sticky nav with mobile menu, hero with marquee, card grid, Swiper carousel, explainer panel, doc carousel, CTA panel, footer.
- Marketing copy points to the studio (`/app/`), the GitHub repo, docs, and the pinned Hugging Face dataset. The earlier "no adaptation" launch gate is closed by this explicit decision.
- Studio accent was aligned to the site's indigo `#4f46e5`; share links additionally support `#/ask/<urlencoded question>` so landing-page examples prefill the studio ask box.
- CI checks wrapper order and rejects any reference-site copy or asset URLs in `site/src` and `site/dist`.

"""Build the octascope seed dataset from pinned OSSInsight Hugging Face revisions.

Outputs studio/public/data/seed/*.parquet + seed-manifest.json.

Sources (pinned revisions, see plan.md §2.1):
- ossinsight-aggregates 9cdc02b723ae9e02f9cafcf866767cdb85c919d8
- ossinsight/github-repos 63ca9aec787ac1b4da38a6a5200fe45fa59e4a35 (topics file only)

repos dimension: HF datasets-server /filter proved unreliable in testing
(503 "index is loading", partial:true empty results), and a full scan of the
29 GB github_repos tables is infeasible at measured bandwidth (~0.87 MB/s).
So the dim is built from the live GitHub API instead: all collection repos
(by name, from collection_items) first, then trending repos by frequency
(by id), within the authenticated rate budget. Snapshot date is recorded in
the manifest. Unresolved ids are counted, not invented.
"""

import hashlib
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "studio" / "public" / "data" / "seed"
CACHE = ROOT / "pipeline" / ".cache"
AGG_REV = "9cdc02b723ae9e02f9cafcf866767cdb85c919d8"
REPOS_REV = "63ca9aec787ac1b4da38a6a5200fe45fa59e4a35"
AGG = f"https://huggingface.co/datasets/ossinsight/ossinsight-aggregates/resolve/{AGG_REV}"
REPOS = f"https://huggingface.co/datasets/ossinsight/github-repos/resolve/{REPOS_REV}"
API_BUDGET = 4200  # stay under GitHub's 5000/hr authenticated core limit

TABLES = [
    ("events_total", f"{AGG}/mv_events_total/mv_events_total-0.parquet", "SELECT * FROM read_parquet(?)"),
    ("repo_monthly_summary", f"{AGG}/mv_repo_monthly_summary/mv_repo_monthly_summary-0.parquet", "SELECT * FROM read_parquet(?)"),
    ("collections", f"{AGG}/collections/collections-0.parquet", "SELECT * FROM read_parquet(?)"),
    ("collection_items", f"{AGG}/collection_items/collection_items-0.parquet", "SELECT * FROM read_parquet(?)"),
]

TRENDING_TRIM = """
WITH ranked AS (
  SELECT *,
         row_number() OVER (PARTITION BY dt, language, period ORDER BY total_score DESC, repo_id) AS rn
  FROM read_parquet(?)
  WHERE period <> '' AND language <> ''
)
SELECT dt, language, period, repo_id, stars, forks, pull_requests, pushes, total_score
FROM ranked
WHERE (language = 'All' AND rn <= 10)
   OR (language <> 'All' AND period = 'past_week' AND dayofweek(dt) = 1 AND rn <= 5)
ORDER BY dt, language, period, rn
"""


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def gh_token() -> str:
    env = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if env:
        return env
    try:
        return subprocess.check_output(["gh", "auth", "token"], text=True).strip()
    except Exception:
        return ""


def gh_get(url: str, token: str):
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "octascope-seed-builder", "Accept": "application/vnd.github+json",
                 **({"Authorization": f"Bearer {token}"} if token else {})},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, None
    except Exception:
        return 0, None


def rate_remaining(token: str) -> int | None:
    status, body = gh_get("https://api.github.com/rate_limit", token)
    if status == 200 and body:
        return body["resources"]["core"]["remaining"]
    return None


def fetch_repo(job, token):
    kind, key = job
    if kind == "name":
        url = f"https://api.github.com/repos/{key}"
    else:
        url = f"https://api.github.com/repositories/{key}"
    for attempt in range(3):
        status, body = gh_get(url, token)
        if status == 200 and body:
            lic = (body.get("license") or {}).get("spdx_id")
            return {
                "repo_id": body["id"],
                "repo_name": body.get("full_name"),
                "owner_login": (body.get("owner") or {}).get("login"),
                "description": body.get("description"),
                "primary_language": body.get("language"),
                "license": lic,
                "stars": body.get("stargazers_count"),
                "forks": body.get("forks_count"),
                "is_fork": bool(body.get("fork")),
                "is_archived": bool(body.get("archived")),
                "is_deleted": False,
                "created_at": body.get("created_at"),
                "pushed_at": body.get("pushed_at"),
            }
        if status in (403, 429):
            time.sleep(2 * (attempt + 1))
            continue
        return None  # 404 etc: unresolved, recorded by caller
    return None


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    CACHE.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs;")
    con.execute("SET enable_progress_bar=false")
    manifest = {"generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "sources": {"ossinsight-aggregates": AGG_REV, "github-repos": REPOS_REV},
                "files": {}, "notes": []}

    def lit(value):
        return "'" + str(value).replace("\\", "/").replace("'", "''") + "'"

    def copy_query(name, sql):
        dest = OUT / f"{name}.parquet"
        con.execute(f"COPY ({sql}) TO {lit(dest)} (FORMAT PARQUET, COMPRESSION ZSTD)")
        n = con.execute(f"SELECT count(*) FROM read_parquet({lit(dest)})").fetchone()[0]
        manifest["files"][name] = {"rows": n, "bytes": dest.stat().st_size, "sha256": sha256(dest)}
        print(f"{name}: {n} rows, {dest.stat().st_size} bytes", flush=True)
        return n

    for name, url, _ in TABLES:
        copy_query(name, f"SELECT * FROM read_parquet({lit(url)})")

    trending_src = CACHE / "mv_trending_repos-0.parquet"
    if not trending_src.exists():
        print("downloading mv_trending_repos (241 MB)...", flush=True)
        urllib.request.urlretrieve(f"{AGG}/mv_trending_repos/mv_trending_repos-0.parquet", trending_src)
    copy_query("trending_repos", TRENDING_TRIM.replace("?", lit(trending_src)))
    manifest["notes"].append("trending_repos trimmed: top10 language='All' all (dt,period) daily + top5/language past_week on Mondays; period/language '' junk rows dropped; contributor_logins dropped.")

    # --- repos dimension universe ---
    coll = con.execute(
        f"SELECT DISTINCT repo_id, repo_name FROM read_parquet('{OUT}/collection_items.parquet') ORDER BY repo_name"
    ).fetchall()
    monthly_ids = [r[0] for r in con.execute(
        f"SELECT DISTINCT repo_id FROM read_parquet('{OUT}/repo_monthly_summary.parquet')").fetchall()]
    trend_freq = con.execute(
        f"SELECT repo_id, count(*) c FROM read_parquet('{OUT}/trending_repos.parquet') GROUP BY 1 ORDER BY c DESC, repo_id"
    ).fetchall()
    jobs = [("name", name) for _, name in coll]
    coll_ids = {rid for rid, _ in coll}
    trend_jobs = [("id", rid) for rid, _ in trend_freq if rid not in coll_ids]
    print(f"collections repos={len(coll)} monthly distinct={len(monthly_ids)} trending distinct={len(trend_freq)}", flush=True)
    print(f"monthly ids not in collections: {len(set(monthly_ids) - coll_ids)}", flush=True)

    token = gh_token()
    remaining = rate_remaining(token)
    print(f"github api remaining={remaining} token={'yes' if token else 'no'}", flush=True)
    budget = API_BUDGET if remaining is None else min(API_BUDGET, max(0, remaining - 300))
    all_jobs = (jobs + trend_jobs)[:budget]
    manifest["notes"].append(
        f"repos dim built via GitHub API on {manifest['generated_at'][:10]}: "
        f"{len(jobs)} collection repos by name first, then trending repos by id in frequency order; "
        f"api calls attempted={len(all_jobs)} (budget {budget}); ids beyond budget or 404 are unresolved and excluded.")
    manifest["repos_universe"] = {"collections": len(coll), "monthly_distinct": len(monthly_ids),
                                  "trending_distinct": len(trend_freq)}

    rows = {}
    unresolved = 0
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(fetch_repo, job, token): job for job in all_jobs}
        done = 0
        for fut in as_completed(futs):
            done += 1
            try:
                row = fut.result()
            except Exception:
                row = None
            if row and row.get("repo_name"):
                rows[row["repo_id"]] = row
            else:
                unresolved += 1
            if done % 500 == 0:
                print(f"  repos resolved {len(rows)} unresolved {unresolved} done {done}/{len(all_jobs)}", flush=True)
    manifest["repos_unresolved"] = unresolved
    manifest["repos_resolved"] = len(rows)

    dest = OUT / "repos.parquet"
    con.execute("""CREATE TEMP TABLE dim (repo_id INTEGER, repo_name VARCHAR, owner_login VARCHAR,
                   description VARCHAR, primary_language VARCHAR, license VARCHAR, stars BIGINT, forks BIGINT,
                   is_fork BOOLEAN, is_archived BOOLEAN, is_deleted BOOLEAN, created_at VARCHAR, pushed_at VARCHAR)""")
    if rows:
        con.executemany("INSERT INTO dim VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                        [(r["repo_id"], r["repo_name"], r["owner_login"], r["description"], r["primary_language"],
                          r["license"], r["stars"], r["forks"], r["is_fork"], r["is_archived"], r["is_deleted"],
                          r["created_at"], r["pushed_at"]) for r in rows.values()])
        # normalize timestamps from API strings
        con.execute(f"""COPY (SELECT repo_id, repo_name, owner_login, description, primary_language, license,
                          CAST(stars AS BIGINT) stars, CAST(forks AS BIGINT) forks, is_fork, is_archived, is_deleted,
                          CAST(created_at AS TIMESTAMP) created_at, CAST(pushed_at AS TIMESTAMP) pushed_at
                          FROM dim ORDER BY repo_id) TO '{dest}' (FORMAT PARQUET, COMPRESSION ZSTD)""")
    n = con.execute(f"SELECT count(*) FROM read_parquet('{dest}')").fetchone()[0] if rows else 0
    manifest["files"]["repos"] = {"rows": n, "bytes": dest.stat().st_size if dest.exists() else 0,
                                  "sha256": sha256(dest) if dest.exists() else None}
    print(f"repos: {n} rows", flush=True)

    # --- optional topics ---
    topics_src = CACHE / "github_repo_topics-0.parquet"
    topics_done = CACHE / "github_repo_topics.done"
    if topics_src.exists() and topics_done.exists() and rows:
        try:
            idset = sorted(rows.keys())
            copy_query("repo_topics",
                       f"SELECT repo_id, topic FROM read_parquet({lit(topics_src)}) "
                       f"WHERE repo_id IN ({','.join(map(str, idset))})")
            manifest["notes"].append("repo_topics filtered to resolved repos dim ids.")
        except Exception as e:
            manifest["notes"].append(f"repo_topics skipped after error: {str(e)[:200]}")
            p = OUT / "repo_topics.parquet"
            if p.exists():
                p.unlink()
            manifest["files"].pop("repo_topics", None)
    else:
        manifest["notes"].append("repo_topics not included (source download unavailable); studio treats it as optional.")

    (OUT / "seed-manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    total = sum(f["bytes"] for f in manifest["files"].values())
    print(f"seed total bytes={total} ({total/1e6:.1f} MB) manifest written", flush=True)


if __name__ == "__main__":
    sys.exit(main())

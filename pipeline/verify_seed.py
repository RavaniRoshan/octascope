"""Verify the built seed dataset. Exit 1 on any failure."""

import json
import sys
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "studio" / "public" / "data" / "seed"
FAIL = []


def check(label, cond, detail=""):
    print(("PASS " if cond else "FAIL ") + label + (f" :: {detail}" if detail else ""))
    if not cond:
        FAIL.append(label)


def main():
    con = duckdb.connect()
    con.execute("SET enable_progress_bar=false")
    files = {p.stem: p for p in SEED.glob("*.parquet")}
    for name in ["events_total", "repo_monthly_summary", "collections", "collection_items", "trending_repos", "repos"]:
        check(f"{name} exists", name in files)
    if FAIL:
        return 1
    total = sum(p.stat().st_size for p in files.values())
    check("seed total <= 35MB", total <= 35_000_000, f"{total/1e6:.1f} MB")

    def q(sql):
        return con.execute(sql).fetchall()

    check("collections = 102", q(f"SELECT count(*) FROM read_parquet('{files['collections']}')")[0][0] == 102)
    check("monthly rows = 179930", q(f"SELECT count(*) FROM read_parquet('{files['repo_monthly_summary']}')")[0][0] == 179930)
    mx = q(f"SELECT max(events_total) FROM read_parquet('{files['events_total']}')")[0][0]
    check("events_total max = 12248722654", mx == 12248722654, str(mx))
    cols = [r[0] for r in q(f"SELECT column_name FROM (DESCRIBE SELECT * FROM read_parquet('{files['trending_repos']}'))")]
    check("trending has no contributor_logins", "contributor_logins" not in cols, str(cols))
    junk = q(f"SELECT count(*) FROM read_parquet('{files['trending_repos']}') WHERE period='' OR language=''")[0][0]
    check("trending no junk rows", junk == 0, str(junk))
    tn = q(f"SELECT count(*) FROM read_parquet('{files['trending_repos']}')")[0][0]
    check("trending trimmed size sane", 50000 <= tn <= 120000, str(tn))
    top = q(f"""SELECT count(*) FROM read_parquet('{files['trending_repos']}')
                WHERE dt = DATE '2025-05-01' AND language='All' AND period='past_month'""")[0][0]
    check("trending 2025-05-01 All past_month = 10 rows", top == 10, str(top))
    rn = q(f"SELECT count(*) FROM read_parquet('{files['repos']}')")[0][0]
    cn = q(f"SELECT count(DISTINCT repo_id) FROM read_parquet('{files['collection_items']}')")[0][0]
    check("repos covers collection repos", rn >= cn, f"repos={rn} collection={cn}")
    named = q(f"SELECT count(*) FROM read_parquet('{files['repos']}') WHERE repo_name IS NULL OR repo_name=''")[0][0]
    check("repos all named", named == 0, str(named))
    if "repo_topics" in files:
        bad = q(f"""SELECT count(*) FROM read_parquet('{files['repo_topics']}') t
                    LEFT JOIN read_parquet('{files['repos']}') r USING (repo_id) WHERE r.repo_id IS NULL""")[0][0]
        check("topics subset of repos", bad == 0, str(bad))
    man = json.loads((SEED / "seed-manifest.json").read_text(encoding="utf-8"))
    check("manifest pinned aggregates rev", man["sources"]["ossinsight-aggregates"].startswith("9cdc02b"))
    check("manifest repos resolved", man.get("repos_resolved", 0) > 0, str(man.get("repos_resolved")))
    print(f"\n{'ALL PASS' if not FAIL else 'FAILURES: ' + ', '.join(FAIL)}")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())

"""Add the optional repo_topics table from the already-downloaded pinned file.

Run after build_seed.py; updates seed-manifest.json in place.
"""

import hashlib
import json
import time
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "studio" / "public" / "data" / "seed"
SRC = ROOT / "pipeline" / ".cache" / "github_repo_topics-0.parquet"


def sha256(p):
    h = hashlib.sha256()
    with p.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def lit(s):
    return "'" + str(s).replace("\\", "/").replace("'", "''") + "'"


def main():
    if not SRC.exists():
        raise SystemExit("No cached github_repo_topics-0.parquet; download it first.")
    con = duckdb.connect()
    ids = [r[0] for r in con.execute(f"SELECT repo_id FROM read_parquet({lit(OUT / 'repos.parquet')})").fetchall()]
    dest = OUT / "repo_topics.parquet"
    con.execute(
        f"COPY (SELECT repo_id, topic FROM read_parquet({lit(SRC)}) "
        f"WHERE repo_id IN ({','.join(map(str, ids))})) TO {lit(dest)} (FORMAT PARQUET, COMPRESSION ZSTD)"
    )
    n = con.execute(f"SELECT count(*) FROM read_parquet({lit(dest)})").fetchone()[0]
    manifest_path = OUT / "seed-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["files"]["repo_topics"] = {
        "rows": n,
        "bytes": dest.stat().st_size,
        "sha256": sha256(dest),
        "source": "ossinsight/github-repos pinned 63ca9aec787ac1b4da38a6a5200fe45fa59e4a35",
        "built_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    notes = [x for x in manifest["notes"] if not x.startswith("repo_topics not included")]
    notes.append("repo_topics filtered to the resolved repos dimension ids.")
    manifest["notes"] = notes
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"repo_topics: {n} rows, {dest.stat().st_size} bytes")


if __name__ == "__main__":
    main()

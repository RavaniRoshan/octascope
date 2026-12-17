"""Execute SQL against the committed seed and return JSON over stdin/stdout.

Protocol: stdin = {"queries":[{"id":"q1","sql":"SELECT ..."}]}
stdout = {"q1": {"columns":[...], "rows":[...]}} or {"q1":{"error":"..."}}
"""

import json
import sys
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "studio" / "public" / "data" / "seed"


def norm(v):
    if v is None:
        return None
    if isinstance(v, float):
        return round(v, 6)
    if hasattr(v, "isoformat"):
        return v.isoformat()
    if isinstance(v, bytes):
        return list(v[:16])
    try:
        json.dumps(v)
        return v
    except TypeError:
        return str(v)


def main():
    payload = json.load(sys.stdin)
    con = duckdb.connect()
    con.execute("SET enable_progress_bar=false")
    # Match the studio worker: every seed parquet is exposed as a named view.
    for p in sorted(SEED.glob("*.parquet")):
        quoted = str(p).replace("'", "''")
        con.execute(f"CREATE VIEW {p.stem} AS SELECT * FROM read_parquet('{quoted}')")
    out = {}
    for item in payload.get("queries", []):
        try:
            rel = con.execute(item["sql"])
            columns = [d[0] for d in rel.description]
            rows = [[norm(v) for v in row] for row in rel.fetchall()]
            out[item["id"]] = {"columns": columns, "rows": rows}
        except Exception as e:
            out[item["id"]] = {"error": str(e)[:400]}
    print(json.dumps(out))


if __name__ == "__main__":
    main()

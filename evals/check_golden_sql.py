"""CI check: all golden SQL executes against the committed seed.

No API key or network needed. Exits 1 on any failure.
"""

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUESTIONS = ROOT / "evals" / "questions.jsonl"

FORBIDDEN = ["issues", "pull_request_creators", "contributor_logins", "github_events", "github_users"]


def main():
    questions = [json.loads(line) for line in QUESTIONS.read_text(encoding="utf-8").splitlines() if line.strip()]
    payload = {"queries": [{"id": q["id"], "sql": q["golden_sql"]} for q in questions]}
    proc = subprocess.run(
        [sys.executable, str(ROOT / "evals" / "exec_sql.py")],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
    )
    if proc.returncode != 0:
        print(proc.stderr[-2000:])
        return 1
    results = json.loads(proc.stdout)
    failures = []
    categories = {}
    for q in questions:
        categories[q["category"]] = categories.get(q["category"], 0) + 1
        r = results.get(q["id"], {})
        if "error" in r:
            failures.append(f"{q['id']}: SQL error: {r['error']}")
            continue
        cols = r["columns"]
        for bad in FORBIDDEN:
            if any(bad == c.lower() or bad in c.lower() for c in cols):
                failures.append(f"{q['id']}: forbidden output column {bad}")
        if set(q["expected_columns"]) != set(cols):
            failures.append(f"{q['id']}: expected {q['expected_columns']} got {cols}")
        if not r["rows"]:
            failures.append(f"{q['id']}: zero rows")
        print(f"PASS {q['id']:6s} {q['category']:15s} {len(r['rows']):4d} rows")
    print(f"\n{len(questions)} questions across {len(categories)} categories: {categories}")
    if failures:
        print("\nFAILURES:\n" + "\n".join(failures))
        return 1
    print("\nALL GOLDEN SQL PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())

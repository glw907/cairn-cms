"""Split the cleanup ledger's delete findings into the delete spec's four tasks.

Run from the repository root:

    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py                the table
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --list T       the findings of task T
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --show ID      one finding in full
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --open T       the ids of T's findings with no outcome
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --declined T   T's declined findings, each with its reason
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --old-names T  a count of the lines that use a name T renames
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --baseline T   a count of T's baseline entries still listed
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --retired T    the test cases T deleted
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-tasks.py --gained       the baseline entries origin/main lacks

The rule, read from the ledger alone so that it gives the same answer after a task changes the code:
a finding on a sign-in or data path goes to `signin`. Any other finding goes to `exports` when it
names a dead-code baseline entry, or when its file holds one. What is left goes to `admin` under
src/lib/admin and src/lib/admin-toolkit, and to `engine` everywhere else.

A task records each finding's outcome as one JSON line in
docs/internal/record/2026-11-30-delete-<task>.jsonl: {"id": "...", "outcome": "applied"} or
{"id": "...", "outcome": "declined", "reason": "..."}. An applied line that deleted a test case
adds "retired": ["<test file>: <test name>"], which only a finding of the class test-only may carry.
"""

import json
import os
import re
import subprocess
import sys

LEDGER = "docs/internal/record/2026-11-29-cleanup-ledger.jsonl"
OUTCOMES = "docs/internal/record/2026-11-30-delete-{task}.jsonl"
BASELINE = "scripts/checks/dead-code-baseline.json"
TASKS = ("exports", "signin", "engine", "admin")
SEARCH_ROOTS = ("src", "packages/cairn-cms-dev/src")
SEARCH_EXTENSIONS = (".ts", ".svelte", ".css", ".mjs")


def read_lines(path):
    with open(path, encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def findings():
    rows = [row for row in read_lines(LEDGER) if row.get("kind") == "finding"]
    baseline_files = {row["path"] for row in rows if row.get("baseline")}
    picked = [row for row in rows if row.get("round") == "delete"]
    for row in picked:
        row["task"] = task_of(row, baseline_files)
    return picked


def task_of(row, baseline_files):
    if row["risk"] == "auth-data":
        return "signin"
    if row.get("baseline") or row["path"] in baseline_files:
        return "exports"
    if row["path"].startswith(("src/lib/admin/", "src/lib/admin-toolkit/")):
        return "admin"
    return "engine"


def outcomes(task, rows):
    """Read a task's outcome file and stop on a line the task could not have meant."""
    path = OUTCOMES.format(task=task)
    if not os.path.exists(path):
        return {}
    known = {row["id"] for row in rows}
    may_retire = {row["id"] for row in rows if row["class"] == "test-only"}
    seen, problems = {}, []
    for number, line in enumerate(read_lines(path), start=1):
        finding = line.get("id")
        if finding not in known:
            problems.append(f"{path}:{number}: {finding} is not a finding of {task}")
        elif finding in seen:
            problems.append(f"{path}:{number}: {finding} has two outcomes")
        elif line.get("outcome") not in ("applied", "declined"):
            problems.append(f"{path}:{number}: outcome must be applied or declined")
        elif line["outcome"] == "declined" and not line.get("reason"):
            problems.append(f"{path}:{number}: a declined finding needs a reason")
        elif line.get("retired") and finding not in may_retire:
            problems.append(f"{path}:{number}: only a test-only finding may delete a test case")
        else:
            seen[finding] = line
    if problems:
        sys.exit("\n".join(problems))
    return seen


def old_name_hits(rows, done):
    """Count the lines that still use the old name of a rename this task applied or still owes."""
    names = [
        row["symbol"]
        for row in rows
        if row["test"] == "N1" and done.get(row["id"], {}).get("outcome") != "declined"
    ]
    if not names:
        return 0
    pattern = re.compile(r"\b(" + "|".join(re.escape(name) for name in names) + r")\b")
    hits = 0
    for root in SEARCH_ROOTS:
        for folder, _, files in os.walk(root):
            for name in files:
                if not name.endswith(SEARCH_EXTENSIONS):
                    continue
                with open(os.path.join(folder, name), encoding="utf-8", errors="replace") as handle:
                    hits += sum(1 for line in handle if pattern.search(line))
    return hits


def baseline_left(rows, done):
    """Count the baseline entries this task's findings name that the baseline file still lists."""
    with open(BASELINE, encoding="utf-8") as handle:
        listed = set(json.load(handle))
    return sum(
        1
        for row in rows
        if row.get("baseline") in listed and done.get(row["id"], {}).get("outcome") != "declined"
    )


def baseline_gained():
    """List the baseline entries the working tree holds that origin/main lacks."""
    before = subprocess.run(
        ["git", "show", f"origin/main:{BASELINE}"], capture_output=True, text=True, check=True
    ).stdout
    with open(BASELINE, encoding="utf-8") as handle:
        return sorted(set(json.load(handle)) - set(json.loads(before)))


def one_line(row):
    narrowed = " NARROWED" if row.get("refuter") == "narrowed" else ""
    return f"{row['id']}\t{row['verdict']}\t{row['test']}\t{row['path']}:{row.get('line') or ''}\t{row['symbol']}{narrowed}"


def main(argv):
    rows = findings()
    if not argv:
        for task in TASKS:
            mine = [row for row in rows if row["task"] == task]
            linked = sum(1 for row in mine if row.get("baseline"))
            files = len({row["path"] for row in mine})
            print(f"{task}\t{len(mine)} findings\t{linked} baseline entries\t{files} files")
        print(f"total\t{len(rows)} findings")
        return
    flag, value = argv[0], argv[1] if len(argv) > 1 else ""
    if flag == "--show":
        match = [row for row in rows if row["id"] == value]
        if not match:
            sys.exit(f"no delete finding has the id {value}")
        print(json.dumps(match[0], indent=2))
        return
    if flag == "--gained":
        for entry in baseline_gained():
            print(entry)
        return
    if value not in TASKS:
        sys.exit(f"name a task: {', '.join(TASKS)}")
    mine = [row for row in rows if row["task"] == value]
    if flag == "--list":
        for row in mine:
            print(one_line(row))
        return
    done = outcomes(value, mine)
    if flag == "--open":
        for row in mine:
            if row["id"] not in done:
                print(row["id"])
    elif flag == "--declined":
        for line in done.values():
            if line["outcome"] == "declined":
                print(f"{line['id']}\t{line['reason']}")
    elif flag == "--old-names":
        print(old_name_hits(mine, done))
    elif flag == "--baseline":
        print(baseline_left(mine, done))
    elif flag == "--retired":
        for line in done.values():
            for case in line.get("retired", []):
                print(f"{line['id']}\t{case}")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])

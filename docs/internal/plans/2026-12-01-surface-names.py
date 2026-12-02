"""Print the published names a branch removed from, and added to, the surface snapshot.

Run from a checkout's root: python3 -I docs/internal/plans/2026-12-01-surface-names.py --base <ref>

It reads scripts/checks/api-surface.md at <ref> through `git show` and in the working tree, and
compares the set of names. A name published on two subpaths counts once. A changed member inside a
type's line changes no name, so it prints nothing for one. The two output lines are always
`removed:` and `added:`, each followed by the sorted names or `(none)`.
"""

import argparse
import re
import subprocess
import sys
from pathlib import Path

SNAPSHOT = "scripts/checks/api-surface.md"
NAME = re.compile(r"^- `([A-Za-z0-9_$]+)`", re.MULTILINE)


def names(text: str) -> set[str]:
    """Return every name the snapshot text lists."""
    return set(NAME.findall(text))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", required=True, help="the git ref to compare the working tree with")
    args = parser.parse_args()
    shown = subprocess.run(
        ["git", "show", f"{args.base}:{SNAPSHOT}"], capture_output=True, text=True, check=False
    )
    if shown.returncode != 0:
        print(f"cannot read {SNAPSHOT} at {args.base}: {shown.stderr.strip()}", file=sys.stderr)
        return 2
    before = names(shown.stdout)
    after = names(Path(SNAPSHOT).read_text(encoding="utf-8"))
    print("removed:", " ".join(sorted(before - after)) or "(none)")
    print("added:", " ".join(sorted(after - before)) or "(none)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""List the branches whose work is provably on origin/main, for the delete spec's branch prune.

Run from the repository root, after `git fetch --prune origin`:

    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-branches.py            every branch and its proof
    python3 -I docs/internal/plans/2026-11-30-cleanup-delete-branches.py --proven   the proven ones, with tips

It reads every remote branch and every local `worktree-agent-*` branch, and deletes nothing. A
branch is proven by the first of these that holds: its tip is an ancestor of origin/main
(`ancestor`), `git cherry` finds every one of its commits on origin/main as an equal patch
(`patches`), its tree equals the tree it forked from (`empty`), or merging it into origin/main
leaves origin/main's tree as it is (`no change`). A branch checked out in a worktree is `in use`
and never proven. Every other branch prints `keep` with the number of commits origin/main lacks.
"""

import subprocess
import sys

MAIN = "origin/main"


def git(*args):
    return subprocess.run(("git", *args), capture_output=True, text=True, check=False)


def lines(*args):
    return [line for line in git(*args).stdout.splitlines() if line.strip()]


def proof(ref):
    """Name the test that shows this ref adds nothing to origin/main, or count what it adds."""
    if git("merge-base", "--is-ancestor", ref, MAIN).returncode == 0:
        return "ancestor", 0
    unique = sum(1 for line in lines("cherry", MAIN, ref) if line.startswith("+"))
    if unique == 0:
        return "patches", 0
    base = git("merge-base", MAIN, ref).stdout.strip()
    if base and git("diff", "--quiet", base, ref).returncode == 0:
        return "empty", 0
    merged = git("merge-tree", "--write-tree", MAIN, ref)
    if merged.returncode == 0 and merged.stdout.split() == [git("rev-parse", f"{MAIN}^{{tree}}").stdout.strip()]:
        return "no change", 0
    return "keep", unique


def branches():
    checked_out = {
        line.removeprefix("branch refs/heads/")
        for line in lines("worktree", "list", "--porcelain")
        if line.startswith("branch ")
    }
    rows = []
    for name in lines("for-each-ref", "--format=%(refname:short)", "refs/remotes/origin"):
        if name in ("origin", "origin/HEAD", MAIN):
            continue
        rows.append(("remote", name.removeprefix("origin/"), name, False))
    for name in lines("for-each-ref", "--format=%(refname:short)", "refs/heads/worktree-agent-*"):
        rows.append(("local", name, name, name in checked_out))
    return rows


def main(argv):
    proven_only = argv == ["--proven"]
    if argv and not proven_only:
        sys.exit(__doc__)
    counts = {}
    for where, name, ref, in_use in branches():
        how, unique = ("in use", 0) if in_use else proof(ref)
        counts[(where, how)] = counts.get((where, how), 0) + 1
        tip = git("rev-parse", ref).stdout.strip()
        if proven_only:
            if how in ("ancestor", "patches", "empty", "no change"):
                print(f"{where}\t{name}\t{tip}\t{how}")
        else:
            print(f"{where}\t{name}\t{how}\t{unique or ''}")
    if not proven_only:
        for (where, how), count in sorted(counts.items()):
            print(f"# {where} {how}: {count}")


if __name__ == "__main__":
    main(sys.argv[1:])

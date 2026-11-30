"""Split the engine into the units the cleanup audit reads.

Run from the repository root:

    python3 -I docs/internal/plans/2026-11-29-cleanup-units.py            the table
    python3 -I docs/internal/plans/2026-11-29-cleanup-units.py --files U  the files of unit U
    python3 -I docs/internal/plans/2026-11-29-cleanup-units.py --unread L units with no read line in ledger L

The rule: every .ts, .svelte, and .css file under src/lib and packages/cairn-cms-dev/src, tests left
out. Files sort by code point within a top-level folder and pack greedily into units of at most 4,000
lines. A file over 2,000 lines is a unit alone. The files directly in src/lib, and every folder under
600 lines, are read together as src/lib/small-folders.
"""

import collections
import json
import os
import sys

EXTENSIONS = (".ts", ".svelte", ".css")
UNIT_LINES = 4000
ALONE_LINES = 2000
SMALL_FOLDER_LINES = 600


def line_count(path):
    with open(path, "rb") as handle:
        return handle.read().count(b"\n")


def source_files(base):
    found = []
    for folder, _, names in os.walk(base):
        for name in names:
            if name.endswith(".test.ts") or not name.endswith(EXTENSIONS):
                continue
            found.append(os.path.join(folder, name))
    return sorted(found)


def pack(name, files, units):
    current, total, number = [], 0, 1
    for path in files:
        lines = line_count(path)
        if lines > ALONE_LINES:
            if current:
                units.append((f"{name}#{number}", current, total))
                number += 1
                current, total = [], 0
            units.append((f"{name}#{number}", [path], lines))
            number += 1
            continue
        if current and total + lines > UNIT_LINES:
            units.append((f"{name}#{number}", current, total))
            number += 1
            current, total = [], 0
        current.append(path)
        total += lines
    if current:
        units.append((f"{name}#{number}", current, total))


def build_units():
    folders = collections.OrderedDict()
    for path in source_files("src/lib"):
        parts = path.split("/")
        key = "src/lib/" + parts[2] if len(parts) > 3 else "src/lib/."
        folders.setdefault(key, []).append(path)
    folders["packages/cairn-cms-dev/src"] = source_files("packages/cairn-cms-dev/src")

    units, small = [], []
    for name, files in folders.items():
        if name == "src/lib/." or sum(line_count(p) for p in files) < SMALL_FOLDER_LINES:
            small.extend(files)
        else:
            pack(name, files, units)
    pack("src/lib/small-folders", sorted(small), units)
    return sorted(units)


def read_units(ledger):
    read = set()
    if not os.path.exists(ledger):
        return read
    with open(ledger, encoding="utf-8") as handle:
        for line in handle:
            if not line.strip():
                continue
            row = json.loads(line)
            if row.get("kind") == "unit" and row.get("status") == "read":
                read.add(row.get("unit"))
    return read


def main(argv):
    units = build_units()
    if len(argv) == 2 and argv[0] == "--files":
        for name, files, _ in units:
            if name == argv[1]:
                print("\n".join(files))
                return 0
        print(f"no unit named {argv[1]}", file=sys.stderr)
        return 1
    if len(argv) == 2 and argv[0] == "--unread":
        read = read_units(argv[1])
        print(sum(1 for name, _, _ in units if name not in read))
        return 0
    if argv:
        print(__doc__, file=sys.stderr)
        return 2
    for name, files, total in units:
        print(f"| `{name}` | `{files[0]}` | `{files[-1]}` | {len(files)} | {total} |")
    print(f"{len(units)} units, {sum(total for _, _, total in units)} lines")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

# cairn update reads the new version through the published scaffold entry

## Status

Accepted

## Context

`cairn update` runs from the package it replaces. It needs two versions of cairn in one run: the old one, to
build the first stock index when the site has none, and the new one, to know which text belongs there now. A probe
imported `@glw907/cairn-cms/scaffold`, ran `npm install` of a second version, and imported the entry again. Node
returned the old modules. A query on the entry's URL loaded the entry again but still reached the cached modules
behind it. Only a child process read the new tables.

A failed update must also leave the site as it was, on the version it started with, without touching a file
that Git ignores, such as `.dev.vars`.

## Decision

The options for reading the new version's shells and generated files were:

1. Import the tables again in the same process.
2. Start the new version's `cairn` bin with a hidden flag, and let it finish the update.
3. Start a child `node` in the site that imports the published `./scaffold` entry and prints
   `siteFiles(record, { takenOver })` as JSON.

We pick option 3. Option 1 returns the old tables. Option 2 turns a hidden flag into a contract between any
two versions. In option 3 the contract is `./scaffold`, a published entry with a surface snapshot.

`cairn update` runs in this order:

1. Refuse unless `git status --porcelain` prints nothing.
2. Read the stock index, or build the first one from the installed version's tables, and import every module
   the rest of the run calls.
3. Save the bytes of `package.json`, the lockfile, and the index.
4. Install both packages in one `npm install --save-exact` at the version or tag given, then check that both
   resolved to one version.
5. Read the new version's files through the child, and check that the package still has each taken-over view.
6. Using the index, write or delete each shell and generated file that nobody edited, and report each edited one by
   name.
7. Run the site's type check, then the new version's `cairn doctor`. Each must exit 0.
8. Record the new version as the index's `engine`.

A failure after step 3 puts back the saved files and each path the run wrote or deleted, then reinstalls. It
never runs `git clean` or a checkout of the whole tree. Afterward it compares the installed versions and
`git status` with the start, and names anything that differs.

A signal that would end the process (Ctrl+C, a closed terminal, or `kill`) counts as a failure: the run stops
after the current child and restores the site. A saved file that someone edits while the checks run is copied to a
temporary folder before the restore, and the report names the copy.

Steps 5 and 6 land in a second change. Until then, `cairn update` installs, checks,
and restores, and leaves the shells and generated files alone.

## Consequences

`siteFiles`, its `takenOver` option, and the shape it returns must work across versions: an older `cairn update`
calls a newer package's `./scaffold`. A break there stops every site on an older version from updating with
`cairn update`.

The new version's code runs only in a child, so a module that `update` needs after the install must be imported
before it. A lazy `import()` on that path would load a file from the new version, or fail if that
file is gone.

The restore puts back the files `cairn update` changed. A file that the site's own check scripts write is named
in the report and left for a person.

# Research for round `setup-screens`

Everything here was measured at `8c2e63264400869023b895c4804619c92824928b` on 2026-12-24, on `pavilion`. Each
mechanism carries a label: **Ran** means the command ran today and its output is quoted, **Read** means the source was
read at the line named, and **Cited** means another document says so and nothing here checked it.

Probes ran in copies under `$HOME/.cache/cairn-tmp` and in the scratchpad
`/tmp/claude-1000/s/422502000028/scratchpad` ("the scratchpad"). The copies are removed. No account was touched and no
credential was read.

## 1. Rulings and sources

Geoff's own words, with where each one is written down:

| Date | Words | Source |
| --- | --- | --- |
| 2026-12-24 | "I'd like to brainstorm the next round of cairn work, with the goal of something that can run 8-10 hours unattended. A backlog cleanup might also be a good option." | the brief |
| 2026-12-24 | "1", to build the setup screens in the normal terminal flow | the brief |
| 2026-12-24 | "For forward.", read as "Go forward". It settles the design and approves no spec and no merge. | the brief |
| 2026-11-10 | "We might be able to improve the design by making it a full-screen app." | `BACKLOG.md:61`, #464 |
| 2026-11-17 | "build straight to the target" | the brief |
| 2026-11-08 | "I'm looking for a polished, clean, and beautiful codebase", with "any over-engineering or duplication removed" | the brief |
| 2026-11-11 | "Screens look like a real Charm tool." | `handoff-installer-redesign.md:25` |
| 2026-11-11 | "The theme screen points to `https://cairn.pub/themes`, with a stub page there while the tool is built. Each theme also links to its own page." | `handoff-installer-redesign.md:26` |
| 2026-11-11 | "The owner can choose the theme's options during setup." | `handoff-installer-redesign.md:28` |
| 2026-11-11 | "The owner is told when an answer can't be changed later." | `handoff-installer-redesign.md:29` |
| 2026-11-11 | "The parity gate is a requirement. The pass can't close until real-terminal frames of `cairn new` are graded beside the exemplars on one checklist by a fresh grader. Each row where an exemplar wins ends in a fix or a written reason." | `handoff-installer-redesign.md:30` |
| 2026-11-13 | "body text uses the terminal's foreground, `COLORFGBG` and `CAIRN_THEME` are read" | `2026-11-13-tui-language-design.md:52` |
| 2026-11-13 | "add `CAIRN_PLAIN=1`, documented in the standard and in `cairn --help`" | `2026-11-13-tui-language-design.md:63` |
| 2026-11-14 | "Default content comes in categories by kind of site, and `cairn new` asks the kind." | `2026-11-14-theme-catalog-design.md:38` |
| 2026-11-15 | The theme question is skipped when a kind has one theme. | `2026-11-14-theme-catalog-design.md:402`, citing `2026-11-15-site-basics-design.md` |
| 2026-11-17 | "the release covers three themes (Waymark, Pennant, Survey) and two kinds of site (`blog` and `organization`). `cairn new` offers those two kinds." | `2026-11-17-route-rounds.md:57`, ruling 5 |
| 2026-11-17 | "`cairn new` offers a kind's listed themes" | `2026-11-17-route-rounds.md:59`, ruling 6 |
| 2026-11-17 | "`access-3` ends with a `decide` page of screenshots. The route doesn't wait for the answer. Changes Geoff asks for land as one more pass before `release-3`." | `2026-11-17-route-rounds.md:212`, standing answer 22 |

The hand-off and the two designs live under `~/Projects/initiatives/`. The rest of the 2026-11-13 design, and the old
terminal standard at `git show a96deb40b^:tool/docs/design/terminal-standard.md`, are Claude's calls that Geoff
approved as a whole. They described the Go command that commit `a96deb40b` deleted.

`docs/internal/engine-rulings.md` `scope-verdict-361` (accept, 2026-11-08) covers the premise: "choosing which
template `cairn new` copies belongs to the operator's tool", and the manifest "never becomes a runtime API or an admin
theme switcher". These screens add no export and no engine surface.

Three Won't-do entries were read before the ground and tier calls. `BACKLOG.md:897` (#508), `:899` (#506), and `:906`
(#501) each say the item "describes only the Go command deleted in `a96deb40b`, and the rebuilt command is a new
design". None of them is restated here.

## 2. The brief's claims, checked

| Claim | Check | Result |
| --- | --- | --- |
| No `src/lib/cli/term/` yet | **Ran** `ls src/lib/cli/` | No `term`. No `commands/new.ts` either. |
| One knip entry makes `term/` pass | **Ran** `node scripts/checks/run.mjs check:dead-code` in a copy with a `term/` file | Without the entry: `new finding: src/lib/cli/term/ground.ts::files::`, FAIL. With `"src/lib/cli/term/index.ts!"`: OK. |
| A helper nothing imports fails | **Ran** the same, with an export only its own file uses | `ground.ts::exports::unusedHelper`, FAIL. An export of `index.ts` is not flagged. |
| `term/` needs no layers change | **Ran** `node scripts/checks/run.mjs check:layers` in the copy | `OK` |
| `example.com` fails `check:idioms` in `term/` | **Ran** `check:idioms` in the copy with the name in a `term/` file | OK. The reader's claim was wrong. |
| `check:errors` bans `console` | **Ran** `check:errors` in the copy | FAIL on `console.log`, OK on `process.stdout.write`. |
| Node reads keys with no library | **Ran** the text-field and key-name probes, section 3 | Holds, with one named check. |
| `@clack/core` 1.6.0 is the fallback | **Ran** `npm view @clack/core` | 1.6.0, `node >= 20.12.0`, three dependencies, 56,045 bytes. Not needed. |
| kitty sets no `COLORFGBG` | **Ran** the environment probe on both grounds | `COLORFGBG` undefined on both. Ghostty also leaves it unset. |
| Color depth comes from `getColorDepth` | **Ran** the environment probe | 24 on kitty. On a pipe the call throws `TypeError: o.getColorDepth is not a function`, so it is read only from a terminal. |
| A live resize reaches the program | **Ran** the resize probe, section 3 | Holds on kitty. A plain redraw leaves a stray line. |
| Theme colors come from `tokens.json` | **Ran** the token probe, section 6 | All 20 combinations resolve with `culori`, which the engine already imports (`src/lib/audit/contrast.ts`). |
| Kind labels come from `definitions/kinds.json` | **Ran** the pack listing, section 6 | The file is not in the package. Section 6 has the fix. |
| Every task but the look is Show | **Ran** `claude-show-merge --ask-only glw907/cairn-cms` | 30 globs, section 10. None matches a file of a Show task. |
| The scripts in `scripts/lab/` run against `dist/` | **Ran** the import and capture probe, section 3 | Holds. |
| `https://cairn.pub/themes` exists | **Ran** `curl -s -o /dev/null -w '%{http_code}\n' https://cairn.pub/themes` | `404`. `https://cairn.pub/themes/waymark` is `404` too. The stub page the ruling names isn't published. |

## 3. Probes

Each probe script is in the scratchpad. `N` is the host's Node,
`/var/home/glw907/.local/share/mise/installs/node/lts/bin/node` (v26.15.1). Node fails inside the capture container,
so every capture command starts it through `distrobox-host-exec`.

**Resize (Ran, kitty only).** `kitty-headless-shot -o rz-$m -s 80x24 -c "distrobox-host-exec env MODE=$m $N
resizeprobe.mjs" sleep:1 shot:a80 resize:60x24 sleep:1 shot:b60 key:q`. With `MODE=naive` the program moved up by
the number of lines it had drawn, and a stray line stayed after the window narrowed, because kitty rewraps the lines
already on screen. With `MODE=reflow` it moved up by `sum(max(1, ceil(width_i / newCols)))` and erased to the end of
the screen, and the redraw was clean. This is the least-proven mechanism in the round. Other terminals may rewrap
differently. The answer is short lines, a pure `rowsAfterReflow(widths, cols)` under test, and a real-terminal
capture in `term-draw`, the first task.

**Environment (Ran).** `envprobe.mjs` under kitty: `isTTY true`, 80 by 24, `TERM=xterm-kitty`, `COLORTERM` and
`COLORFGBG` undefined. `getColorDepth()` gave 24. With `NO_COLOR=1` it gave 1, with `TERM=dumb` 1, with
`TERM=xterm-256color` 8, with `TERM=xterm` 4, and with `FORCE_COLOR=0` 1.

**Text field (Ran).** `fieldprobe.mjs` under `readline.emitKeypressEvents` and raw mode. Typing, Backspace, the
arrows, End, a CJK letter, and an accented letter each arrived as one key event. The emoji `🏔️` arrived as two. So the
named check is: the field holds its value as one string and splits it into characters again on every change, and the
cursor column equals the painted width for ASCII, CJK, an accented letter, and an emoji with a variation selector.
`node:readline` passes that check, so no prompt library is needed. The probe's own cursor arithmetic had a bug, which
is the reason for one owner of the redraw that knows the row the cursor rests on.

**Key names (Ran).** `readline.emitKeypressEvents` on a `PassThrough` stream names a bracketed paste as `paste-start`
and `paste-end`, names the arrows, Home, End, Delete, Backspace, and Tab, gives `\x03` as `c` with `ctrl`, and gives a
lone escape as `escape`. A test can drive a fake input stream.

**A script against `dist/` in a real terminal (Ran).** `distprobe.mjs` imports
`dist/cli/setup/index.js`, prints a title, and waits in raw mode.

```text
$ kitty-headless-shot -o distshot -s 80x24 -c "distrobox-host-exec $N distprobe.mjs" sleep:1 shot:s key:ctrl+c sleep:1 shot:after
kitty-headless-shot: warning: 'term-headless' runs a Fedora past its support end (2025-12-15); ...
exit 0
$ grep -c 'Set up a new cairn site' distshot/s.ansi
1
$ grep -c 'stopped, code 130' distshot/after.ansi
1
```

So the "Shot" row of the spec's "Every task" works as written: the capture exits 0, and a title can be counted in the
text capture.

**Repo checks on a reader beside setup (Ran).** A new `src/lib/cli/setup/choices.ts` that imports `node:fs`,
`culori`, and `resolveSourceRoot`, exported from `setup/index.ts`, passed `check:dead-code`, `check:layers`,
`check:idioms`, `check:comments`, `check:errors`, and `npx eslint` in the copy, each with exit 0.

**Commands the goals name (Ran in a copy, today).**

```text
$ npm run -s check:consumers-must      -> check:consumers-must: OK, exit 0
$ npm run -s check:surface             -> check:surface: OK, exit 0
$ node scripts/checks/run.mjs check:dead-code   -> check-dead-code: OK, exit 0
$ node scripts/checks/run.mjs check:layers      -> OK, exit 0
$ npx vitest run src/tests/unit/cli-update.test.ts src/tests/unit/cli-take-over.test.ts \
    src/tests/unit/cli-pages.test.ts src/tests/unit/cli-setup.test.ts src/tests/unit/cli-child.test.ts
  -> 5 files passed, 95 tests passed
$ npx vitest run packages/cairn-cms-dev/src/media-seed/put-object.test.ts   -> 1 file passed, 1 test passed
$ npm pack --dry-run --json 2>/dev/null | grep -c '"definitions/kinds.json"'   -> 0 (9 seconds)
$ grep -c "'--ignore-scripts'" src/lib/cli/setup/install.ts src/lib/cli/site/update.ts src/lib/cli/site/child.ts
  -> install.ts:1, update.ts:1, child.ts:0
$ grep -c 'npm ci --ignore-scripts' src/lib/cli/site/update.ts   -> 0
$ ls docs/decisions/0025-*.md | wc -l   -> 0
$ node scripts/lab/term-screens.mjs --list   -> Cannot find module (no file yet)
```

`src/tests/unit/media-seed-dist-spawn.test.ts` failed in the copy only because the copy had no built dev package. Its
own message says to run `npm run package` first. `npm run check:docs-gate` failed in the copy only at
`check:symbols`, with "no release tag reachable from HEAD", because the copy has no git history. No goal names it.

## 4. A light terminal with no variable

kitty and Ghostty set no `COLORFGBG`, so the brief's rule (`CAIRN_THEME`, then `COLORFGBG`, then dark) draws the
dark palette on a light ground for most owners of a light terminal. Contrast against the ground, from `culori`'s
`wcagContrast`:

| Palette on ground | Muted | Subtle | OK | Failing | Unknown | Accent |
| --- | --- | --- | --- | --- | --- | --- |
| Dark palette on dark `#2e3440` | 5.04 | 6.68 | 6.53 | 5.63 | 6.52 | 4.13 |
| Light palette on light `#E4E7EC` | 5.27 | 6.87 | 4.96 | 5.34 | 4.97 | 4.85 |
| Dark palette on light `#E4E7EC` | 2.00 | 1.51 | 1.54 | 1.79 | 1.55 | 2.44 |

On the third row the labels, the stage line, the clock, and the detail lines nearly vanish.

A third look fixes it without asking the terminal anything. When nothing names the ground, all text is written in the
terminal's own color with no dim attribute, and only the marks carry color, in mid-tones that hold on both grounds. A
mark whose role is Muted takes the terminal's own color too. Dimmed text was drawn first and dropped: its help line
measured 1.57 to 1 on the light ground, from the captured pixels, against 1.51 for the dark fallback. Measured
mid-tones, light ground then dark ground: ok `#2a904b` 3.26 and 3.09, failing `#da534f` 3.18 and 3.17, unknown
`#b17000` 3.27 and 3.08, accent `#8968d4` 3.39 and 2.97. A color holds 3 to 1 on both grounds when its luminance is
between 0.199 and 0.23, so the accent needs a small move and a test holds every mid-tone to 3 to 1. The captures are
`light-novar-failed.png` and `dark-novar-failed.png` in the inline reference of section 5.

This is a method call, by Geoff's ruling of 2026-11-13 that body text uses the terminal's foreground. Asking the
terminal for its background color would also work, and the brief rules it out.

## 5. Exemplars and the reference

Each exemplar ran with a throwaway `HOME` in the scratchpad and stopped at its first prompts. Nothing was installed or
created.

| Exemplar | Command, inside a script that sets the throwaway `HOME` | Captures | What it shows |
| --- | --- | --- | --- |
| create-astro 5.3.3 | `npx --yes create-astro@5.3.3 --dry-run`, with `npm_config_cache` and `npm_config_userconfig` in the throwaway home and `ASTRO_TELEMETRY_DISABLED=1` | `ex-astro-dark/`, `ex-astro-light/`, `ex-astro-dry/` | One asking pass, per-step progress, the last screen left in scrollback |
| `gh` 2.108.0 | `gh auth login`, with `GH_CONFIG_DIR` and the XDG folders in the throwaway home and the token variables unset; cancelled at the second prompt | `ex-gh-dark/`, `ex-gh-light/` | A choice list and its cursor on both grounds |
| rustup-init | `rustup-init --no-modify-path`, with `CARGO_HOME` and `RUSTUP_HOME` in the throwaway home; option 3 cancels | `ex-rustup-dark/`, `ex-rustup-light/` | The plan stated first, and a review before acting |

`fly launch` is left out. The machine has no `fly` binary, and the command needs an install and an account.

The checklist the grader uses is the hand-off's: the plan stated first, one asking pass, a warning at the point of
commitment, a review before acting, per-step progress, a failure that says what to do, resume, narrow and no-color
behavior, and the last screen left in scrollback. Three rows have a written reason before any grading, because their
screens are held for the round that wires the accounts and the build: resume, the warning at the point of commitment,
and the finished screen.

**The rendered reference.** The mockups in `~/Projects/initiatives/cairn-setup/research/installer-mockups/flow.html`
are full-screen and dark only. Frame "7b. Build: a step fails" is the reference for the marks, the spacing, and the
failure block, and frame "9c Too small (48 columns)" for the too-small state. Inline drawing changes this much: a
stage line such as `1 of 4 · Site` replaces the rail, the sample has no box, the clock sits two spaces after the title,
no time is right-aligned, there is no count bar, no scroll key, and no `o open` key, and the last screen stays in
scrollback. Because no mockup shows a light ground or inline drawing, an inline reference was rendered too, by
`inlineref.mjs`: eight images named `<ground>-<look>-<state>.png`. The grounds are `dark` and `light`, the look is
`named` (set by `CAIRN_THEME`) or `novar` (no variable), and the states are `running` and `failed`.

The references are in `~/.local/state/cairn-setup-screens/refs/`, copied there on 2026-12-24: `inline/` with eight
images, and `astro/`, `gh/`, and `rustup/` from the exemplar folders. If an exemplar folder is missing, `term-shots`
captures it again with the command above.

## 6. Kinds, themes, and the sample

**Kinds (Read, then Ran).** `definitions/kinds.json` holds five kinds, each with `id`, `label`, `description`, and
`defaultFeatures`. `sets/` holds `blog` and `organization`, so those two are offered. The labels and descriptions
shown: "Blog", "Dated posts, newest first. For a journal, a newsletter, or news.", and "Organization", "Several pages
about a group, with a news section. For a club, a team, a nonprofit, or a small business."

The file does not ship. `package.json` `files` has no `definitions`, `scripts/build/emit-definitions.mjs` writes only
the kind ids into the schemas, and no module under `src/lib` holds a label. A probe shows the fix: with
`definitions` added to `files`, `npm pack --dry-run --json` lists `definitions/kinds.json`. `site-choices` adds
`definitions/kinds.json` to `files` and reads it through `resolveSourceRoot`, as `setup/starter-set.ts` reads `sets/`.
`package.json` is on no Ask-only glob. The other two fixes were passed over: a generated module needs a change under
`scripts/checks/**`, which is Ask-only, and a label in each set's manifest repeats what `kinds.json` already says.

**Themes (Read).** From each `src/lib/themes/<id>/cairn-theme.json`:

| Theme | Kinds | Description | Options |
| --- | --- | --- | --- |
| Waymark | `blog` | "An intentionally neutral look that's easy to edit." | none |
| Survey | `blog` | "A reading look drawn from topographic quad sheets." | "Map detail": "Survey sheet: map details throughout" (default), "Trace: contour lines in the header only". "Ink color": "Water blue" (default), "Revision purple". |
| Pennant | `organization` | "A two-color club and team look that's easy to recolor." | "Colors": "Fireweed and spruce" (default), "Navy and gold", "Scarlet and charcoal", "Purple and silver", "Orange and blue". |

**Sample colors (Ran).** `tokenprobe.cjs` resolved all 20 combinations of theme, mode, and option with `culori` alone.
`tokens.json` uses three value forms: an oklch object, `var(--name)`, and `color-mix(in oklab, <a> N%, <b>)`. The nine
tokens the sample uses are `color-base-100`, `color-base-content`, `color-primary`, `color-primary-content`,
`color-secondary`, `color-accent`, `color-neutral`, `color-neutral-content`, and `color-muted`. Three rows, as a check
for the task's test:

| Theme, mode, option | The nine colors |
| --- | --- |
| Waymark, light | `#fafafa #222222 #1f598a #f7fdff #6a6257 #3d6f8c #2a2620 #f6f5f3 #5d5750` |
| Survey, dark, water blue | `#11171e #e6e8ea #7fb5e4 #0b2236 #c79a6a #9fb9cc #262e38 #e6e8ea #a2a9b1` |
| Pennant, light, navy | `#f8f8fa #12151b #122441 #f8f8fa #eab532 #eab532 #102c5a #f6f9fc #4d5156` |

Survey's "Map detail" changes no color, and no terminal shows a theme's fonts. The screen says both.

## 7. The copy

Every string a person reads, in Microsoft's UI-text voice. Where an admin page already has the words, the string
matches it (`docs/admin/create-your-site.md`, `docs/admin/before-you-start.md`). Words in braces are data. A task
that needs a string this table lacks writes it in the same voice and lists it in its pull request.

| Screen | Where | String |
| --- | --- | --- |
| Every screen | stage line | `1 of 4 · Site`, with stages Site, Accounts, Review, Build |
| Every screen | keys | `Enter continue · Ctrl+C stop`. A list adds `↑↓ choose` in front. With ASCII marks: `Up/Down choose - Enter continue - Ctrl+C stop`. |
| Welcome | title | Set up a new cairn site |
| Welcome | lead | Setup has four stages. |
| Welcome | stage rows | Site: Name the site and choose its look. Accounts: Approve access to GitHub and Cloudflare in your browser. Review: Check every setting. Build: Create the site and run the first deploy. |
| Welcome | heading | Have these ready |
| Welcome | rows | A personal GitHub account. A Cloudflare account with the Workers Paid plan. A domain that is active on Cloudflare. |
| Site name | label and help | Site name. It shows at the top of every page. |
| Site name | empty value | Enter a site name. |
| Kind | label | Kind of site |
| Kind | rows | each kind's label and description, from `definitions/kinds.json` |
| Theme | label and help | Theme. It controls how your site looks to readers. |
| Theme | rows | each theme's name and description, from its manifest |
| Theme | one theme | {Theme} is the theme for this kind of site. |
| Theme | link | See every theme at https://cairn.pub/themes |
| Theme | sample | {site name}, then: A heading. Body text looks like this. A link. A note in muted text. |
| Theme | sample note | The sample shows colors only. Fonts appear on your site. |
| Theme | Survey | Map detail doesn't appear in the sample. |
| Theme | fewer than 256 colors | This terminal can't show the theme's colors. |
| Options | label and rows | each option's label and choices, from the manifest, default first |
| AI crawlers | label and help | AI crawlers. Choose whether AI companies can use your content to train their models. This setting doesn't affect search engines. |
| AI crawlers | choices | Block AI training (default). Allow AI training. |
| Review | title | Review the settings |
| Review | site rows | Site name, Kind of site, Theme, each option's label, AI crawlers |
| Review | account rows | Domain, Address, Sign-in email, Repository, Worker, Database, Bucket, GitHub App, Folder |
| Review | keys | `↑↓ choose · Enter change · Ctrl+C stop` |
| Review | last row | Create the site |
| Progress | title | Setting up {site name}, then the clock as minutes and seconds |
| Progress | steps and details | data from the caller |
| Progress | failed step | What happened. What setup did. Left in place. What to do. |
| Progress | stopped | Setup stopped. Then one line from the caller. |
| Too small | whole screen | Make the window larger to continue. Setup needs at least 60 columns and 24 rows. |
| Lab runner | first line | Sample data. Nothing is created. |

The sample data's step labels come from `docs/admin/create-your-site.md` lines 92 to 99: Write the site files; Set up
the database, storage bucket, and email; Commit the site; Store the deploy key in GitHub; Push the site to GitHub; Run
the first deploy; Connect your address; Sign in to the admin. Sample account values use `example.com`. The sample
names include a suffixed set, such as `field-notes-2`, so the row count is tested at its longest.

The default for AI crawlers is "Block AI training", after the page's `--posture decline` example. The page describes
the old flow, with a different order and key letters on the review screen. Rewriting it belongs to the round that
unhides the command, and the closeout files that item.

The strings passed `register-check`'s mechanical gate with this file: section 15 has the two runs.

## 8. The choices, screened, and three records

Three choices pass the screen in `planning-a-system.md`: each is costly to reverse once later screens are drawn on it.
The first task that builds on each writes its record to `docs/decisions/` as `Accepted`, before the code:
`term-draw` writes 0025 and 0027, and `term-ground` writes 0026. The next free number is 0025.

**0025, "Setup's screens draw inline, on streams they are handed".** Context: record 0013 gives every command one
frame that writes once, at the end, and setup needs a view that redraws while it runs. Geoff picked the normal
terminal flow over a full-screen app on 2026-12-24. Options: (1) a full-screen app on the alternate screen; (2) inline
screens that redraw in place and stay in scrollback; (3) line-by-line prompts with no redraw. We pick 2. `term/` takes
`{input, output, env}` as arguments and never reads `process` itself, one module owns every write and knows the row
the cursor rests on, and a resize redraws in place with no clear-screen sequence. A view returns a result (finished
with its answers, stopped, or no terminal) and never exits. A stop carries code 130. This is the one exception to
0013: while a view runs, it is the writer, and the frame writes again after it returns. Consequences: every screen
must fit the window, so the floor is 60 columns by 24 rows with a too-small state, and a final screen may be longer
because nothing redraws it. Both streams must be terminals that can move the cursor, so `TERM=dumb` or a pipe gives
the no-terminal result, and the caller falls back to flags. Undoing this means a new draw module, and the views'
state and update functions stay.

**0026, "Setup's screens read the ground and the tier from the environment".** Context: the screens need colors that
hold on a light and a dark ground, and kitty and Ghostty don't say which they have. Options: (1) ask the terminal for
its background color; (2) read `CAIRN_THEME`, then `COLORFGBG`, then assume dark; (3) read the same two, and when
neither names the ground, color only the marks, in mid-tones. We pick 3. Body text always uses the terminal's own
color, and on an unnamed ground so does every label, with no dim attribute. `CAIRN_THEME` is `light` or `dark`. The
last field of `COLORFGBG` is light when it is 7 or 15. Color depth comes from `getColorDepth` on a terminal. One ink,
with no color or weight sequence, applies under a non-empty `NO_COLOR` or a depth of 1. ASCII marks apply under a
locale that isn't UTF-8. `CAIRN_PLAIN` counts only as exactly `1`, and means one ink, ASCII marks, and no motion: no
spinner and no ticking clock. The roles carried over are Muted, OK, Failing, Unknown, and Accent, and the marks are
Pass, Failing, Held, Not started, Fix, Spinner, Sep, and Ellipsis. Consequences: an owner with an unusual ground sets
one variable. A plain run still moves the cursor, so it is no screen-reader mode, and the closeout files that item.
Undoing this means changing one module.

**0027, "Setup reads its keys with Node, and no prompt library".** Context: the screens need a text field and a choice
list. Options: (1) `@clack/core` 1.6.0; (2) `node:readline`'s `emitKeypressEvents` with raw mode. We pick 2. It adds
no dependency, and one owner of the redraw is simpler than a library's own renderer beside ours. The check that
decides it: the text field holds one string, splits it into characters again on every change, and keeps the cursor
column equal to the painted width for ASCII, CJK, an accented letter, and an emoji with a variation selector. Section
3 shows it passes. Consequences: `term/` owns paste, Home, End, and Backspace itself. If the check fails on a terminal
later, option 1 replaces one module.

**Record 0023** changes in `seed-env`. Its last two sentences say `cairn-media-seed` "starts `cf` itself, with the
whole environment", which the task makes false. The task rewrites them to say the tool drops the same names, and that
a test fails when the two lists differ.

## 9. Notes for the tasks

- **Worktree setup.** A task's worktree needs the whole line from `cairn-build`: `npm ci && npm ci --prefix
  examples/showcase && (cd examples/showcase && npx svelte-kit sync)`. Without the showcase's modules,
  `check:dead-code` fails with "File '$app/tsconfig' not found".
- **knip shapes the split.** Every `term/` file must be reachable from `term/index.ts`, and each spine task edits that
  file. So the spine tasks run one after another.
- **`term-draw` goes first.** It rests on the least-proven mechanism, the redraw after a resize. `index.ts` exports
  one function that opens the terminal from `{input, output, env}`. It returns a handle the screens draw through, or
  the no-terminal result when a stream is no terminal or `TERM` is `dumb`, and it writes nothing in that case.
  `commands/new.ts` will call it, so the draw owner, the key reader, and the too-small state have a caller before the
  first screen exists. The view state and the draw owner are separate: a screen is a pure function of state, size,
  ground, and tier, and returns lines. The lab runner starts here with one sample named `draw`, three lines of which
  one is 78 cells wide, so that the task can capture a resize in a real terminal.
- **`term-ground`.** The handle gains the look: the ground (`light`, `dark`, or `unknown`), the tier, the marks, and
  a paint function. That gives the palette and the marks a caller.
- **The public surface.** After the round, `index.ts` exports the opener and one function for each screen: Welcome,
  the questions, Review, and Progress. Each returns a result and never exits. The lab runner calls the same functions.
- **`term-progress`.** Names come from `schema/cairn-setup-event.schema.json`: kinds `step_started`, `step_done`,
  `step_failed`, `waiting`, `resumed`, `summary`, and a failure's `step`, `reason`, `happened`, `did`, `do`, `left`,
  `detail`. While a run is live the list fits the window. A final screen prints every line of a failure, since
  nothing redraws it.
- **`term-review`.** At one row each the screen is 25 rows: six site rows, nine account rows, and ten rows of title,
  headings, and spacing. It must fit 24, which is #402's finding in the old design. The task groups rows or drops
  spacing, and a test holds it at 60, 80, and 120 columns with the suffixed sample names. It shows no reasons column
  and no repository preview, since no name is derived in TypeScript yet.
- **`site-choices`.** `resolveSourceRoot` resolves the package by its own name, so a unit test reads the real
  `definitions/` and `src/lib/themes/`.
- **`seed-env`.** `putObject` in `packages/cairn-cms-dev/src/media-seed/run.ts` (lines 134 to 169) calls
  `execFileSync('npx', ['cf', ...])` with no `env`. `src/lib/cli/site/child.ts` holds the 13 withheld names and starts
  npm on Windows as `npm-cli.js` under `process.execPath`. The dev package can't import that module, so it holds the
  same names and a test compares the two. On Windows it starts `npx-cli.js`, which npm keeps beside `npm-cli.js`
  (**Read**, not run on Windows). The pull request says "not proven on Windows".
- **`site-fixes`.** `loadStockIndex` (`stock-index.ts:124` to `134`) checks only page names, and the refusal reuses
  the condition `site.index-unreadable`, so `conditions.test.ts:141` still expects 53. `takeOverPage` writes the copy,
  the saved text, and the shells before the index. `copyPaths(name)` in `take-over.ts` is imported by `give-back.ts`,
  `changes.ts`, `update-files.ts`, and `update.ts`, so moving it touches all four. No schema changes.
- **`update-wording`.** `update.ts:276` ends "Then run npm ci to reinstall." `update.ts:49` holds `INSTALL_FLAGS`, and
  `setup/install.ts:39` repeats the flags. The shared list goes in `site/child.ts`, beside `runNpm`. A search of the
  repository found no other reader of the message, and the other files that name `--ignore-scripts` are test helpers
  and check scripts with their own install lines.
- **`term-shots`.** The matrix: every screen and state at 80 by 24 on four grounds (dark and light named by
  `CAIRN_THEME`, dark and light with no variable); every screen at 60 and 120 columns on the dark ground with no
  variable; the theme and progress screens under `NO_COLOR=1`, an ASCII locale, and `CAIRN_PLAIN=1`; and the
  too-small state at 50 by 24. That is about 75 captures. A grader gets the PNGs, the reference, and the old
  standard's five rows (margin, mark column, title weight, color use, density).

## 10. Minutes, size, and tiers

**Ran** `task-report --repo cairn-cms`, window 2026-11-25 to 2026-12-25: planned path median 80 minutes and p90 90
(n=166); actual path median 63.5 and p90 140; actual over planned 0.9 at the median and 1.7 at p90; local gates median
26.3; CI wait on the pull request median 41.4; fix rounds median 1. Planning misses: 158 in 86 of 211 merged pull
requests, of which 44 were file-list and 39 mechanism.

**Last round's pace (Ran `gh pr list --state merged`).** Round `setup-local`'s longest path was 280 planned minutes
and took about 272 on the wall, from 08:53 to 13:17 on 2026-12-24. That is a ratio of 0.97.

**Sizes of last round's pull requests**, as changed lines in total, outside `src/tests/`, and inside it:

| Pull request | Total | Outside tests | Tests |
| --- | --- | --- | --- |
| #474 | 228 | 108 | 120 |
| #475 | 477 | 314 | 163 |
| #477 | 231 | 150 | 81 |
| #478 | 673 | 372 | 301 |
| #479 | 483 | 249 | 234 |
| #480 | 259 | 13 | 246 |
| #481 | 80 | 66 | 14 |
| #482 | 397 | 381 | 16 |

Three of eight passed 400 lines in total, and none passed 400 outside tests. The old Go screens were 2,484 lines in 16
files without tests, so the six screen tasks average about 400 lines of source each if the port is line for line. The
TypeScript is expected to be shorter, and question 1 of the spec says what happens when a task passes the limit.

**This round's minutes.**

| Task | Minutes | Like task |
| --- | --- | --- |
| `term-draw` | 75 | #478, the runner |
| `term-ground` | 50 | #474, 60 planned, 54 on the wall |
| `term-welcome` | 50 | #475 |
| `term-progress` | 75 | #478 |
| `term-questions` | 85 | the report's median, 80 |
| `term-theme` | 70 | #479 |
| `term-review` | 65 | #479 |
| `term-shots` | 75 | `survey-baselines` |
| `term-look` | 30 | `survey-look`, 45 planned |
| `term-close` | 30 | #483 |
| `site-choices` | 55 | #474 |
| `seed-env` | 40 | #474 |
| `site-fixes` | 70 | #477 |
| `update-wording` | 30 | #481 |

The total is 800 planned minutes, or 25 points of weekly usage at 32 planned minutes a point. The longest path is the
seven screen tasks, `term-shots`, and then `term-look` or `term-close`: 470 + 75 + 30 = 575 planned minutes. At 0.97
that is about 560 minutes on the wall, or 9.3 hours.

**Tiers (Ran).** `claude-show-merge --ask-only glw907/cairn-cms` printed 30 globs: `src/lib/auth/**`,
`src/lib/auth-crypto/**`, `src/lib/github/**`, `src/lib/sveltekit/csrf*.ts`, `src/lib/sveltekit/auth-*.ts`,
`src/lib/sveltekit/commit-log.ts`, `src/lib/sveltekit/guard.ts`, `src/lib/sveltekit/preview.ts`,
`src/lib/admin/csrf-context.ts`, `src/lib/sveltekit/dev-gate.ts`, `src/lib/stock/hooks.ts`, `src/lib/stock/admin.ts`,
`src/lib/admin/CsrfField.svelte`, `migrations*/**`, `examples/showcase/migrations*/**`, `templates/*/migrations*/**`,
`**/hooks.server.ts`, `**/preview/[[]token[]]/**`, `**/admin/signups/**`, `wrangler.*`, `cloudflare.config.ts`,
`cloudflare.*.config.ts`, `scripts/checks/**`, `scripts/gate/**`, `scripts/release/**`, `.github/workflows/**`,
`.github/ci-green.json`, `.claude/**`, `CLAUDE.md`, and `**/CLAUDE.md`. None matches `src/lib/cli/**`,
`src/tests/**`, `scripts/lab/**`, `knip.jsonc`, `package.json`, `docs/decisions/**`, `packages/cairn-cms-dev/**`,
`CHANGELOG.md`, or `MIGRATION-NOTES.md`. So 13 tasks are Show, and the spec needs no merge terms.

## 11. Backlog verdicts

The scoped sweep covered the milestone `setup design`, the items tagged `#initiative:cairn-setup`, and the On touch
items whose path a task's files match. **Ran** `check-backlog`: `ok`.

| Item | Verdict | Mechanism and reason |
| --- | --- | --- |
| #464 full-screen installer | fold | `BACKLOG.md:61`. Geoff picked the inline flow on 2026-12-24, and record 0025 holds the answer. `term-draw` writes the record. |
| #834 seed tool's environment and Windows name | fold | `media-seed/run.ts:151`. `seed-env`, 40 minutes. |
| #813 stock index paths | fold | `stock-index.ts:124`. `site-fixes`. |
| #815 half-done take-over | fold | `take-over.ts`, `takeOverPage`. `site-fixes`, 70 minutes with #813. |
| #840 failed-restore message | fold | `update.ts:276`. `update-wording`. |
| #845 one list of install flags | fold | `update.ts:49`, `setup/install.ts:39`. `update-wording`, 30 minutes with #840. |
| #400 failure sentences from one table | keep, milestone `setup design` | The screen draws a failure it is handed. The table of sentences comes with the adapter. |
| #402 summary in 24 rows | keep, milestone theme rounds | `term-review` holds the sample data to 24 rows. Real account names arrive with the adapter. |
| #405 credential left behind | keep, milestone `setup design` | Belongs to the finished screen, held for a later round. |
| #461 what to revoke | keep, milestone `setup design` | Belongs to the finished screen. |
| #462 domain chooser with nothing selected | keep, milestone `setup design` | Belongs to the domain screen. The choice list here always marks one row. |
| #463 doubled App name | keep, milestone `setup design` | No name is derived in TypeScript yet. |
| #468 countdown from a runner event | keep, milestone `setup design` | Belongs to the browser approval screen. |
| #469 `--plan` stream's last event | keep, milestone `setup design` | Belongs to the adapter and `commands/new.ts`. |
| #811, #807, #808, #792, #560, #553, #453, #355, #356, #349, #408, #470, #473, #422, #424, #397 | keep, where each stands | Each names a file or a screen no task here changes. |
| #388, #389, #393, #437, #841, #842, #843, #457, #456, #435, #428, #395, #383 | keep, where each stands | Tagged for the initiative, and outside the files. |
| #648, #628, #846 | keep, on touch | Their paths (`media-seed/bin.ts`, `media-seed/assemble.ts`, `.github/workflows/test.yml`) are in no task's files. |

`check-backlog --due` prints 12 or more Unplaced items, so a full sweep is due. It is a separate session and no part
of this round.

The closeout files five items: rewrite `docs/admin/create-your-site.md` and name `CAIRN_THEME` and `CAIRN_PLAIN` in
`cairn --help` when the command is unhidden; publish the page at `https://cairn.pub/themes` and link each theme to
its own page; record each screen's exact text at 60, 80, and 120 columns in `src/tests/unit/cli-term-text.test.ts`
once Geoff has merged the look; a linear mode with no cursor movement for a screen reader; and the `theme-catalog`
job, which has refused launch check 3 two rounds running (section 15).

**`docs/STATUS.md`.** Under "Immediate next action", the sentence that starts "The sign-in and account rounds" becomes:

> Round `setup-screens` (`docs/internal/plans/2026-12-24-setup-screens-spec.md`) built the screens of `cairn new` on
> sample data. That is most of route pass `access-3`, taken ahead of rounds `access` and `setup`. Those two come
> next, after a sitting that measures `cf auth login`. They still owe the browser approval, domain, finished, and
> resume screens, and the code that joins the screens to setup's steps.

**`ROADMAP.md`.** One paragraph joins "The pre-beta pass series and the release", after its first paragraph:

> Round `setup-screens` ran before rounds `access` and `setup` (Geoff, 2026-12-24). It built the terminal screens of
> `cairn new` in `src/lib/cli/term/` on sample data, which is most of route pass `access-3`. Rounds `access` and
> `setup` join those screens to the account steps and the build, and add the browser approval, domain, finished,
> and resume screens. The command stays hidden until they land.

## 12. Start conditions, read today

```text
$ claude-worktree-busy /var/home/glw907/Projects/cairn-cms     -> exit 0
$ gh run list --repo glw907/cairn-cms --branch main --status completed --limit 12
  e2e, design, test: success on push at 8c2e63264 (2026-12-24T21:17Z)
  catalog-check: success on schedule at a0d834775 (2026-12-24T20:24Z)
$ gh pr list --repo glw907/cairn-cms --state open               -> none
```

The launch checks, the word count, the linters, and `claude-chain-stops` ran after the spec was written. Their output
is in section 15.

The weekly usage read was not run again, since it starts a session. The brief gives 69 percent on all models today.
The chain starts after the reset on 2026-12-25 at 11pm Anchorage time, under the default 85 percent. Geoff's Claude
sign-in ends between December 28 and 31, so he runs `claude auth login` before the start.

## 13. Planning misses that bear on these files

From the `## Planning misses` of round `setup-local`'s pull requests:

- #477, #481, #482, file-list: a row asked for a fix in a folder the `Files:` line left out, and a search for a
  changed line covered too few folders. Here each fix task's `Files:` line was checked against a search of the whole
  repository for the line it changes (section 9).
- #479, mechanism: a flag was picked without a probe. Here each mechanism in the spec carries a label, and the two
  that only a read supports say so.
- #482, stale-fact: a draft value was never run. Here the sample colors and the copy's sources were read from the
  files at the commit.

## 14. The denials log

`~/.local/state/claude-denials.jsonl` holds 69 denials in the last 30 days. None is for `kitty-headless-shot`,
`distrobox`, `knip`, `npm run package`, `test:site-copies`, a script in `scripts/lab`, `simplify`, `task-report`, or
`node scripts`. One is for `timeout 300 npx vitest run`, so a task runs Vitest with no `timeout` in front. The `gh pr`
denials are merges from a session that may not merge.

## 15. After the spec was written

Each ran on the spec as it stands, on 2026-12-24.

**The word count.** The limit for 14 tasks is 600 + 14 x 300 = 4,800 words outside the tables.

```text
$ grep -v '^ *|' docs/internal/plans/2026-12-24-setup-screens-spec.md | wc -w
4066
```

**The goals.** Each fenced goal was measured by a script that reads the spec. The longest is `term-draw` at 2,341
characters, under the 8,000 of launch check 6.

**Launch checks 3 to 6.** The first run was on the spec without the waiver sentence, and check 3 refused:

```text
$ claude-task-launch --print --name term-draw --model opus --effort medium --goal-file <scratch>/goal-term-draw.txt \
    --spec docs/internal/plans/2026-12-24-setup-screens-spec.md --repo glw907/cairn-cms
check 3: test.yml job theme-catalog took 32.1 of its 40 minutes in run 51661031409, over 80 percent
exit 1
```

`gh run view` on the last twelve completed runs of `test.yml` gave these minutes for the `theme-catalog` job, newest
first, every one a success: 29.3, 32.1, 22.7, 32.5, 25.7, 24.7 on pushes to `main`, then 26.8, 27.2, 23.3, 25.1,
23.1, 23.3 on the last round's close pull request. Two of the last ten pass 32 minutes, which is 80 percent of the
cap. `BACKLOG.md` holds no item for it. With the waiver sentence in the spec, the same command passed checks 3 to 6
and printed the launch line, launching nothing:

```text
run from /var/home/glw907/Projects/cairn-cms:
claude --bg --name term-draw --model opus --effort medium --permission-mode auto --settings '{...}' '/goal Load `building-from-specs` first. Load `cairn-pass`. Build task term-draw of ...'
exit 0
```

**The stops.**

```text
$ claude-chain-stops docs/internal/plans/2026-12-24-setup-screens-spec.md --repo glw907/cairn-cms
term-look: Ask, then nothing
exit 0
```

**The linters.** `register-check`'s mechanical gate, on both files, from the worktree root:

```text
$ vale docs/internal/plans/2026-12-24-setup-screens-spec.md
0 errors, 0 warnings and 0 suggestions in 1 file.
$ tellgrader --register docs docs/internal/plans/2026-12-24-setup-screens-spec.md
"findings": [], "tells_per_1000_words": 0, and four warnings of the check `empty-own`
$ vale docs/internal/plans/2026-12-24-setup-screens-research.md
0 errors, 0 warnings and 0 suggestions in 1 file.
$ tellgrader --register docs docs/internal/plans/2026-12-24-setup-screens-research.md
"findings": [], "tells_per_1000_words": 0, and eleven warnings of the check `empty-own`
```

**After the check.** The session that ordered the spec replaced the dimmed look with the undimmed one (section 4),
redrew the inline reference, and dropped the question about it. The checks above were run again on the result.

**Cleanup.** The probe copy `$HOME/.cache/cairn-tmp/screens-chk` was removed. The references are in the folder section
5 names.

## 16. Departures from the brief

- The split is 14 tasks, not the reader's 12. There is no capture-rig task: the lab runner lands with the draw
  owner, and each screen task carries one real-terminal capture. `term-draw` is new and goes first, so that the
  least-proven mechanism is tested and captured before any screen is drawn on it. `site-choices` is new, because
  the kind labels don't ship. The look is two tasks: `term-shots` captures, grades, and fixes as a Show task, and
  `term-look` is the Ask task that changes only the proof file, as `survey-look` did.
- The reader of kinds, themes, and colors sits in `src/lib/cli/setup/choices.ts`, so it doesn't share `term/index.ts`
  with the spine.
- `update-wording` holds on `site-fixes`, since both change `update.ts`. `seed-env` changes record 0023 and launches
  on Opus, because it decides what a child process may read.
- The ground rule gains a third state, `unknown` (section 4).
- Screens need a terminal that can move the cursor, so `TERM=dumb` gives the no-terminal result and not one ink.
- The old standard exempted the terminal view from `CAIRN_PLAIN`. Here it means one ink, ASCII marks, and no motion.
- The route's acceptance 6 records text at 80 and 120 columns. This round tests 60, 80, and 120, as the brief says.
- "Each theme also links to its own page" (Geoff, 2026-11-11) is not built: no manifest holds a page address and
  `https://cairn.pub/themes/waymark` is `404`. The closeout files it.
- The owner is not told here that an answer can't change later. The names the account steps lock are sample values
  in this round, and the Accounts screens carry that notice.
- The round order lives in `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, outside this
  repository, so the closeout edits `docs/STATUS.md` and `ROADMAP.md` only.
- The no-context reader step of the writing standard did not run, since this session may dispatch no subagent. For
  the same reason only the mechanical gate of `register-check` ran, and its three agent gates did not.
- The weekly usage read was not run again, and no goal names `check:docs-gate`: in a copy it fails at
  `check:symbols`, which needs the release tags.
- Launch check 3 refuses today (section 15), so the spec carries a second question and the waiver sentence.

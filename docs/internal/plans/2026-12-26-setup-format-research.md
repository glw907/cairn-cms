# Research for round `setup-format`

This file holds the evidence for `docs/internal/plans/2026-12-26-setup-format-spec.md` ("the spec"). Everything
here was measured at `f1e305f65cf1da77f275b8a43e9c4f8075882507`, which was `origin/main` on 2026-12-26, unless a
line says otherwise. Each source carries one of three labels: documented (the maker's own page), community (a
page by someone else, with its address), or measured (a command run for this file, with its output).

Commands ran in a copy of that commit outside the repo, after `npm ci`, `npm run package`, and the showcase
install, so that nothing was written in a checkout. Greps ran in the worktree itself.

## 1. The rulings

The design is `~/.local/state/cairn-setup-screens/setup-format-design.md`. It wins over this file and over the
mocks, and Geoff's quoted words win over it. He picked look 1 of the mocks ("1 looks perfect.") and said "You can
write the spec." on 2026-12-26.

### The rule

Markdown decides structure, spacing, and order. Terminal features only decorate, and each one stands for
something Markdown has. Spacing, position, capitals, and marks carry the structure alone when there is no color.

| Markdown has | The screen shows |
| --- | --- |
| Page title | All capitals, bold violet, with the stage line under it. The site's own name is never in a title. |
| Section heading | Title Case, bold violet, with a blank row under it. |
| Question name, label, choice, step | Only the first word capitalized. |
| A paragraph that introduces a list | Ends with a colon, with a blank row under it. |
| Numbered list, bullets | A violet number with a period. A violet bullet. |
| Two-column table | A muted label and a value. The value starts at the same column on every screen. |
| Quote or alert | A margin line `▌` in the first column: amber for "needs you", red for "failed" or a refused answer, and nothing else. |
| Task list | `●` done, `■` failed, `◐` waiting, `○` not started. |
| Link | On its own line where it can be, violet and underlined, clickable (OSC 8). |
| Inline code | A light tint behind a sign-in code or a command, in bold. |
| Emphasis | Muted italic, only for help a person can skip. |

### The page

- The title row holds the title at the left and, at the right end, the place: `1 of 4 · Site`. During the build
  the place also holds the time since the start: `4 of 4 · Build · 2:10`. Welcome has no place. `·` separates
  only in the title row.
- The stage line sits under the title: four segments of equal width, one space apart, across the text width.
  A finished stage is heavy and violet. The current stage fills from the left by the share of its questions or
  steps done, heavy violet then thin muted. A failed stage is red. The rest are thin and muted. Welcome shows
  four empty segments.
- The dots that stood for questions not asked yet go. One muted italic line says what is left: "Next: theme, AI
  crawlers".
- The key line reads `Enter continue   Esc back   Ctrl+C stop`: the key bold, its action muted, three spaces
  between two keys. A key that does nothing on a screen isn't named there.
- A window can be as small as 60 by 24. Below that, the screen is one callout.
- There are no Nerd Font icons. Plain mode (`CAIRN_PLAIN=1`) and no color keep working, with ASCII marks in
  plain mode.

### Colors

| Role | Dark ground | Light ground | Today in `look.ts` |
| --- | --- | --- | --- |
| violet | `b9a5fb` | `6a3cc9` | `9d84ec`, `7246cf`; between grounds `8c6cd6` |
| muted | `a8a49e` | `615d57` | the same |
| ok | `7ccd8e` | `197037` | the same |
| bad | `ff8e86` | `b71824` | the same |
| warn | `f7ac4d` | `915200` | the same |
| tint | `3b3650` | `dcd6f0` | none |

With 256 colors, violet is code 147 on dark and 62 on light, and the tint is 238 on dark and 189 on light. Every
other 256-color code and every 16-color code stays as it is. With 16 colors there is no tint, and bold alone
carries a code span.

### Behavior

- Esc goes back one question and keeps the answers. On the first question it goes back to Welcome. On Welcome it
  does nothing.
- On Review, Esc only cancels an open edit. "Nothing is created before this." stands beside "Create the site".
- A long list scrolls, with `↑ 4 more` above and `↓ 7 more` below.
- Setup asks the terminal for its background color. The order is `CAIRN_THEME`, the answer, `COLORFGBG`, then
  today's in-between look.

### What the design leaves out on purpose

A key that copies the sign-in code, a key that reopens a link, number keys for choices, a progress bar in the
terminal's tab, and first-letter jumps in a list. Each is a call Claude made.

## 2. Measurements

Each line here is measured.

### The ground query

`scripts/lab/term-probe.mjs` doesn't exist yet. `format-draw`, the first task, commits the script below and runs
it before any query code is written. This text ran from a scratch folder with the two commands under it, and each wrote `probe: da1 ended 1 ms color
rgb:2e2e/3434/4040 chunks 1`. An earlier version that also kept the bytes of each read gave the table.

```js
// cairn-cms: asks the terminal for its background color (OSC 11) with a device-attributes request behind
// it, and writes what came back, and after how long, to the file named as the first argument.
import { writeFileSync } from 'node:fs';
const [, , out, waitBefore = '0'] = process.argv;
const { stdin, stdout } = process;
const chunks = [];
await new Promise((r) => setTimeout(r, Number(waitBefore)));
stdin.setRawMode(true);
stdin.resume();
const asked = Date.now();
let ended;
const done = new Promise((resolve) => {
  const timer = setTimeout(() => resolve('timeout'), 1000);
  stdin.on('data', (chunk) => {
    chunks.push(chunk);
    const all = Buffer.concat(chunks).toString('latin1');
    if (/\x1b\[\?[\d;]*c/.test(all) && ended === undefined) {
      ended = Date.now() - asked;
      clearTimeout(timer);
      setTimeout(() => resolve('da1'), 300);
    }
  });
});
stdout.write('\x1b]11;?\x1b\\\x1b[c');
const how = await done;
stdin.setRawMode(false);
stdin.pause();
const all = Buffer.concat(chunks).toString('latin1');
const color = /\x1b\]11;([^\x07\x1b]*)(?:\x07|\x1b\\)/.exec(all)?.[1] ?? 'none';
const line = `probe: ${how} ended ${ended ?? 'never'} ms color ${color} chunks ${chunks.length}`;
writeFileSync(out, `${line}\n`);
console.log(line);
await new Promise((r) => setTimeout(r, 4000));
```

The two commands, as they ran. `<node>` is what `command -v node` prints and `<tmux>` what `command -v tmux`
prints (`/home/linuxbrew/.linuxbrew/bin/tmux`, version 3.8a). tmux gets a server of its own with `-L`, which
ends with its command, so nothing is stopped by hand.

```text
kitty-headless-shot -o $T/probe-kitty -s 80x24 -c "distrobox-host-exec <node> $PWD/scripts/lab/term-probe.mjs $T/probe-kitty.txt" sleep:2 shot:s
kitty-headless-shot -o $T/probe-tmux -s 80x24 -c "distrobox-host-exec env TERM=xterm-256color <tmux> -L cairnprobe -f /dev/null new-session '<node> $PWD/scripts/lab/term-probe.mjs $T/probe-tmux.txt 500'" sleep:4 shot:s sleep:3
```

| Where | Ended by | After | Color | The read |
| --- | --- | --- | --- | --- |
| kitty | DA1 | 0 ms | `rgb:2e2e/3434/4040` | one read: `ESC ]11;rgb:2e2e/3434/4040 ESC \ ESC [?62;52;c` |
| kitty, with `Field` and Esc typed first | DA1 | 3 ms | the same | the typed bytes in a read of their own, the reply in the next |
| tmux 3.8a, a client attached | DA1 | 2 ms | the same | one read, DA1 `ESC [?1;2;4c` |
| tmux, with `Field` and Esc typed first | DA1 | 3 ms | the same | one read: `Field ESC ESC ]11;rgb:… ESC \ ESC [?1;2;4c` |

Two facts a builder needs from these. The typed Esc can sit directly before the reply's own ESC, so the reader
matches the whole reply and passes the earlier byte on as a key. And tmux's screen reads `[exited]` by the time
of the shot, so its result is read from the file the probe wrote, never from `s.ansi`. Without `TERM` set, tmux
refuses to start under kitty ("missing or unsuitable terminal: xterm-kitty").

Not measured: a reply split over two reads, a reply later than the limit, and Ghostty on this machine. The
design's own runs give kitty 3 ms, tmux with no client DA1 at 2 ms and no color, a terminal that answers nothing
1,002 ms, and Ghostty 1.4.0 4 ms. Tests on a fake stream cover the split and the late reply.

### Contrast

A script computed WCAG contrast for each role on each ground. The pass marks are 4.5 to 1 for violet and muted,
which color text, and 3 to 1 for the marks and lines.

| Ground | violet | muted | ok | bad | warn |
| --- | --- | --- | --- | --- | --- |
| dark set on `#000000` | 9.84 | 8.47 | 10.98 | 9.47 | 10.96 |
| dark set on `#2e3440` | 5.85 | 5.04 | 6.53 | 5.63 | 6.52 |
| light set on `#ffffff` | 6.77 | 6.54 | 6.15 | 6.63 | 6.16 |
| light set on `#fbf1c7` | 5.97 | 5.76 | 5.42 | 5.84 | 5.43 |

The dark set passes on every gray up to `#3b3b3b` and the light set from `#d7d7d7`. The 155 grays between pass
neither and get one ink. `#fdf6e3`, `#002b36`, and `#1e1e2e` each pass with one set. Code 147 is `#afafff`
(10.40 on black) and code 62 is `#5f5fd7` (5.12 on white).

The tint is faint by design: `#3b3650` on `#2e3440` is 1.09 to 1, on black 1.83, and the light tint on white
1.41. Bold carries a code span where the tint doesn't show.

### The Esc key

Node v26.15.1, `readline.emitKeypressEvents` on a `PassThrough`:

| Bytes | What arrives |
| --- | --- |
| `ESC` alone, default | `escape` after 503 ms |
| `ESC` alone, with `{ escapeCodeTimeout: 100 }` as the second argument | `escape` after 102 ms, `meta` set |
| `ESC` then Enter in one read | one key, `return`, `meta` set |
| `ESC a` | `a`, `meta` set |
| `ESC ESC` | one `escape`, `meta` set |
| `ESC ESC [ A` | `up`, `meta` not set |

The last row is why the rule names the bytes as well as `meta`: a key whose `meta` is set, or whose `sequence`
begins with two ESC bytes, is Esc alone, and the other key is dropped.

### The drawing pieces

A script called `measureText` and `wrapRow` from the built package:

| Case | Today | Wanted |
| --- | --- | --- |
| An OSC 8 link with 25 shown cells | measures 92 | 25 |
| A bold span wrapped over three lines | bold isn't closed at a line end or opened again | each line closes and reopens it |
| A row with the lead `▌ ` wrapped over three lines | the mark is on one line | on all three |
| A tinted `npx cf auth delete cairn-setup` at 44 columns | split over two lines | moved whole to the next line |

### What kitty's text capture holds

`s.ansi` writes a 24-bit color in the colon form, `38:2:185:165:251`, never with semicolons. A change of style
splits the text, so a Shot row greps only words that share one style.

## 3. Mechanisms and sources

| Mechanism | Label | Source |
| --- | --- | --- |
| One question on a page with a way back | documented | <https://design-system.service.gov.uk/patterns/question-pages/>: "Always include a Back link component at the top of question pages" |
| A check page before anything is made, with a way to change each answer | documented | <https://design-system.service.gov.uk/patterns/check-answers/>: "make it clear the transaction will not be complete until a user confirms their information is correct" |
| Headings, code spans with a background, callouts, links, bullets, and tables drawn in a terminal without the Markdown marks | community | <https://github.com/MeanderingProgrammer/render-markdown.nvim> |
| Bold, dim, italic, and underline as the modifiers a terminal theme has for markup | documented | <https://docs.helix-editor.com/themes.html> |
| A 16-color scheme follows the user's own palette | documented | <https://github.com/zyedidia/micro/blob/master/runtime/help/colors.md> |
| Clickable links: `OSC 8 ; params ; URI ST`, closed by `OSC 8 ; ; ST`; cells with the same URI and the same `id` light up together | community | <https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda> (egmontkob), which also says "Both VTE and iTerm2 limit the URI to 2083 bytes." |
| OSC 8 and OSC 11 in Ghostty | documented | <https://ghostty.org/docs/vt/reference>, which lists both and has no row for DA1 |
| Headline capitals for a page title and a section heading, sentence capitals for a label, a message, and a list entry | documented | <https://docs.openstack.org/doc-contrib-guide/ux-ui-guidelines/ui-text-guidelines/ui-text-capitalization.html> |
| A subsection heading capitalizes its first word | documented | <https://www.man7.org/linux/man-pages/man7/man-pages.7.html>, whose own section names are in capitals with no stated rule |
| A page title in all capitals | assembled | the man-page habit above plus Geoff's ruling |
| OSC 11 with a device-attributes request behind it as the end of the wait | measured | section 2; no maker's page was found that states the pairing |
| Contrast pass marks of 4.5 to 1 and 3 to 1 | documented | WCAG 2.2, success criteria 1.4.3 and 1.4.11 |
| The sequence runner | assembled | record 0029 |

This file makes no claim about how any editor learns its background color or draws a frame.

## 4. Files

Each list is a search with its count.

- `git ls-files src/lib/cli/term | wc -l` prints 16: `cells.ts`, `choice-list.ts`, `draw.ts`, `index.ts`,
  `keys.ts`, `look.ts`, `progress-state.ts`, `progress.ts`, `questions.ts`, `review.ts`, `rows.ts`,
  `terminal.ts`, `text-field.ts`, `text.ts`, `theme-sample.ts`, and `welcome.ts`. The folder is 1,972 lines.
- `git ls-files 'src/tests/unit/cli-term-*' 'src/tests/unit/_fake-*' | wc -l` prints 9: `_fake-questions.ts`,
  `_fake-terminal.ts`, and the `draw`, `ground`, `progress`, `questions`, `review`, `theme`, and `welcome`
  tests. They hold 87 tests, and all pass.
- `git grep -l "cli/term" -- src scripts knip.jsonc package.json` prints 8: `knip.jsonc` (the entry
  `src/lib/cli/term/index.ts!`), `scripts/lab/term-screens.mjs`, the two fakes, and four of the tests. Nothing
  under `src/lib/cli/setup` or `src/lib/cli/commands` imports a screen yet.
- `git grep -n "openTerminal(" -- src scripts` prints 3: `scripts/lab/term-screens.mjs:169`,
  `src/lib/cli/term/terminal.ts:65`, and `src/tests/unit/_fake-terminal.ts:73`. Each caller awaits it after
  `format-query`.
- `git grep -l 'showWelcome\|showQuestions' -- . ':!docs/internal'` prints 7: `scripts/lab/term-screens.mjs`,
  `src/lib/cli/term/index.ts`, `questions.ts`, `welcome.ts`, `src/tests/unit/_fake-questions.ts`,
  `cli-term-review.test.ts`, and `cli-term-welcome.test.ts`. `format-back` changes all seven.
- `git grep -n -E 'CAIRN_THEME|COLORFGBG|CAIRN_PLAIN|NO_COLOR' -- src scripts` hits only `src/lib/cli/term` and
  `scripts/lab/term-shots.mjs` (lines 10, 70, 71, 76, 78, and 124).
- `ls docs/decisions | sed -n '$p'` prints `0027-setup-reads-its-keys-with-node.md`, so 0028 to 0030 are free.
- `src/lib/cli/setup/choices.ts:6` imports `resolveColor` from `../../audit/contrast.js`, so code under
  `src/lib/cli` may use that module, and `check:layers` passes with it.

Dismissed: `examples/showcase` (no screen is drawn there), `src/lib/cli/root-help.ts` (the command stays
hidden), and `docs/admin/create-your-site.md` (it describes the deleted wizard under a rebuild note, and
`setup-live` rewrites it).

## 5. Words

The mocks don't bind words. These do. Each is a call Claude made unless section 1 quotes Geoff for it.

Titles: SET UP A NEW SITE, DESCRIBE THE SITE, SIGN IN TO CLOUDFLARE, CHOOSE A CLOUDFLARE ACCOUNT, CHOOSE A
DOMAIN, REVIEW THE SETTINGS, SETTING UP YOUR SITE, SETUP STOPPED, SETUP DIDN'T FINISH, YOUR SITE IS LIVE, and
CONTINUE SETTING UP. This round builds the first, second, sixth, seventh, eighth, and ninth. `setup-live` builds
the rest.

- A title never holds the site's name. On an ending, the first row under the stage line is the table row "Site
  name" with the name as its value. The running Progress screen doesn't show the name.
- The end of a good run says "{site} is set up" today. It becomes YOUR SITE IS SET UP until `setup-live` makes
  it YOUR SITE IS LIVE.
- Welcome: "Setup has four stages:" and "Have these ready:". The four stage texts and the three things to have
  ready stay as `welcome.ts` has them.
- Section headings: What to Do, What Setup Left in Place, Needs Attention. The `→` before "What to do" goes.
- Key lines: `Enter continue   Ctrl+C stop` on Welcome; `Enter continue   Esc back   Ctrl+C stop` on a text
  question; `↑↓ choose   Enter continue   Esc back   Ctrl+C stop` on a list; `↑↓ choose   Enter change   Ctrl+C
  stop` on Review; `Enter keep   Esc cancel` with an edit open; `Ctrl+C stop` on Progress; none on an ending or
  the too-small screen. ASCII marks say `Up/Down`, as today.
- "Next: kind of site, theme, AI crawlers", naming the questions still to come, in lower case after the colon.
- "Nothing is created before this." beside "Create the site".
- `↑ 4 more` and `↓ 7 more`. With ASCII marks: `... 4 more above` and `... 7 more below`.
- A refused answer keeps its sentence, such as "Enter a site name."
- A step cut short by Ctrl+C keeps "This step may not have finished."

## 6. Screens

`M` is `~/.local/state/cairn-setup-screens/mocks`. A file there is `M/<look>/<state>.png`. The looks `dark`,
`light`, and `narrow` hold 26 states each, `plain` 24, `no-color` and `narrow-plain` 10 each, and `unknown` and
`mid` 8 each. The mocks bind layout, marks, and color.

### What each mock shows

- `dark/welcome.png`: the title in bold violet, four thin segments, a blank row, "Setup has four stages:", a
  blank row, four rows of a violet number, a bold stage name, and the stage text at the label column, a blank
  row, "Have these ready:", a blank row, three rows with a violet bullet, a blank row, the key line.
- `dark/name.png`: the title row, the stage line with the first segment barely filled, the heading "Site name"
  in bold violet, the help "It shows at the top of every page." in muted italic, the field `> ` with the
  cursor, then a red `▌` in the first column with a red `■` and "Enter a site name.", the "Next:" line, the key
  line. A blank row parts each of these.
- `dark/question.png`: the answered row "Site name  Field Notes", the heading "Kind of site", its help, the
  marked choice `> Blog` in bold violet with its description at the label column, a blank row between choices
  that wrap, "Next: theme, AI crawlers", the key line.
- `dark/theme.png`: answered rows with a muted label and the value at the label column, the heading "Theme",
  help in muted italic with the themes address violet and underlined inside it, `> Waymark`, the sample, the
  key line.
- `dark/review.png` and `dark/review10.png`: `3 of 4 · Review`, three full segments and one thin, the marked
  row `> Site name` in bold violet, six site rows, a blank row, the account rows, a blank row, "Create the site"
  in bold with "Nothing is created before this." muted beside it, the key line. With ten account rows the blank
  row above the title is gone and the screen uses all 24 rows.
- `dark/editname.png`: the marked row with its help under it and the field `> Field Notes` indented, the other
  site rows, `Enter keep   Esc cancel`.
- `dark/building.png`: `4 of 4 · Build · 1:48`, the fourth segment part filled, green `●` on done steps, an
  amber `◐` and a bold label on the step that waits, an amber `▌` beside every line of its callout, the link
  violet and underlined on a line of its own, muted `○` on the steps to come, `Ctrl+C stop`.
- `dark/twelve.png`: twelve steps, the running one with the spinner and a bold label, its detail muted under it.
- `dark/waiting12.png`: `↑ 5 more`, the steps in view, the callout with its amber margin on every line, the
  blank one and the link included, `↓ 1 more`.
- `dark/failed.png`: SETUP DIDN'T FINISH, three violet segments and a fourth part red, a red `■` and a bold
  label on the failed step with its detail muted, a red `▌` beside the table rows "What happened" and "Left in
  place", the heading "What to Do", and a sentence whose command is tinted and bold. No key line.
- `dark/stopped.png`: SETUP STOPPED, done steps with a muted `●`, the step cut short with `○`, a bold label,
  and "This step may not have finished." muted, then "What to Do" and "Run `npx cairn new` in this folder to
  continue." with the command as a code span.
- `dark/finished.png`: the row "Site name  Field Notes" first. The rest of that mock is `setup-live`'s.
- `dark/small.png`: an amber `▌` beside both wrapped lines, no title, no keys.
- `unknown/welcome.png`: the title bold in the terminal's own color. Only the numbers and bullets carry the
  in-between violet.
- `mid/review.png`: everything in the terminal's own color, with bold where the dark look has bold violet.
- `no-color/review.png`: no color, the same marks, heavy and thin segments.
- `plain/welcome.png` and `plain/failed.png`: segments of `=` where the dark look is heavy and `-` where it is
  thin, ` - ` in the title row, `-` bullets, `+`, `!`, and `o` marks, and `|` as the margin mark.

### Where a mock is wrong

The design lists these, and the words or rule beside each wins.

- `options`, `theme`, and `editname` drop the blank row above the title though there is room. It stays.
- `narrow/attention` breaks a tinted command. A tinted span that fits a line is never split.
- `editname` leaves out the account rows. They stay, or fold by the rule below.
- `attention` leaves out the sign-in link and What Setup Left in Place. Both are `setup-live`'s and stay.
- `resumed` turns approved sentences into table rows. The sentences stay.
- `failed` shows eight step labels and leaves out "What setup did". That row stays.
- The mocks put a value at the 20th column, counted from 1: the two cells of margin and a label 17 wide. The
  design's note says `LABEL_WIDTH = 18`, which is today's number and puts the value one cell further right. The
  spec follows the mocks: `LABEL_WIDTH` becomes 17.

### Rows

The design's prototype measured each state at 80 and at 60 columns, and every one fits 24 rows. Review with ten
account rows takes 24 rows at 80 and 23 at 60. Welcome with the old-records notice takes 24 at 60. Not measured:
the finished screen with Needs Attention, the sign-in link, and What Setup Left in Place together. An ending may
be longer than the window, since it is printed once and scrolls.

When a screen is taller than the window it gives up rows in this order: the blank row above the title, the
"Next:" line, then the answers already given, oldest first. Review gives up its group gaps after the first two.
A long list keeps five choices or more and the marked one in view, with the counts above and below. Review with
an edit open folds the rows far from the open one into the counts, and the theme sample is the last thing to
go. Progress folds its step list the same way around the running step, and a callout counts as rows in use.

### Scrollback

Welcome is erased once passed. A finished stage leaves its title, stage line, and answers, with no key line.
Nothing already in the scrollback is ever rewritten.

## 7. Notes for each task

These say where things go. A builder may choose another shape where a row doesn't name one.

**`format-draw`.** In `cells.ts`, `measureText` counts an OSC 8 opening or closing sequence as zero cells, with
either end mark (`ESC \` or BEL). In `text.ts`, `wrapRow` ends each line by closing every style and link still
open, and begins the next by opening them again with the same sequences, so the pieces of one link keep its
`id=`. Text under a background color stays whole when it fits the width, and moves to the next line when it
doesn't fit the rest of this one. A word wider than the width breaks at the cell limit, as today. `Row` gains an
optional `mark`: text for the first cell of the margin, painted by the caller and repeated on every wrapped
line. In `keys.ts`, `emitKeypressEvents` takes `{ escapeCodeTimeout: 100 }` as its second argument, and the
`meta` rule of section 2 applies. The comment at `keys.ts:34` about Shift+Tab changes with it. No link helper
and no new style lands here, since `check:dead-code` fails an export that no screen uses: the tests build each
sequence themselves. The probe of section 2 lands here too, as `scripts/lab/term-probe.mjs`, with its two runs.

**`format-query`.** A new `ground.ts` asks, reads, and measures. `openTerminal(streams, options?)` returns
`Promise<Terminal | undefined>`. `options.query: false` writes nothing. `options.ground` names `dark`, `light`,
or `mid` in place of an answer, for a capture that can't make a mid-gray window. Raw mode goes on before the
query. The input's `data` goes through a filter into a `PassThrough`, and the key decoder reads the
`PassThrough`. The filter stays for the whole run. During the wait it collects the reply and passes every other
byte on, in order. After the wait it drops a late reply, holding back only an unfinished sequence that has
begun with `ESC ]` or `ESC [ ?`, and only for 100 ms. Byte 0x03 during the wait restores the terminal, and
`openTerminal` resolves to a terminal whose every `show` resolves at once as stopped with code 130, so a caller
needs no new branch. The fake terminal turns the query off unless a test hands it a reply.
`scripts/lab/term-screens.mjs` keeps the query off unless it is run with `--query`, and takes `--ground <name>`.
The wait is skipped when `CAIRN_THEME` is valid, when the look is one ink or plain, and when the terminal has
16 colors or fewer. The design's words are "when color depth is under 24-bit or 256", which this file reads as
under 256.

The ground gains a value. `mid` means the terminal answered and neither set of colors passes. `unknown` still
means nothing named the ground, and it keeps record 0026's look: in-between colors on the marks, and text in
the terminal's own color.

**`format-palette`.** `look.ts` takes the colors of section 1 and the styles the rule names: heading, strong,
help, link, code, and key. A link is written as an OSC 8 link with an `id=` wherever color is on. Under one ink
or plain mode the address is printed as text. On a `mid` ground a heading is bold, a link is underlined, and
nothing is colored or tinted. The marks stay Unicode there.

**`format-frame`.** `rows.ts` changes `drawStage` into the title row and the stage line, and `drawKeys` into
the new key line, in place. `progress.ts` drops its own `drawHead` for the same helper. A heading helper and
the margin mark for a callout land here with their first users. `LABEL_WIDTH` becomes 17, and Welcome's
`NAME_WIDTH` goes, so that its stage text starts at the same column. `Marks` gains the heavy and thin segment
glyphs (`━` and `─`, `=` and `-` in ASCII) and the margin mark (`▌`, `|` in ASCII).

**`format-welcome`.** The intent of commit `5e0e2da97` on branch `welcome-tweak`, built here and never merged:
`Marks` gains `bullet` (`•`, `-` in ASCII), the two lines that end in a colon, a blank row under each, the
numbered stages, and the bulleted needs. `git show 5e0e2da97` prints it. The too-small screen becomes a
callout with the amber mark on both lines.

**`format-back`.** A new `sequence.ts` exports `runSequence`. It is one view: one `terminal.show` and one
painter, with the step and the answers in its state. `showSite(terminal, { kinds })` in `questions.ts` runs
Welcome and the site questions on it and replaces `showWelcome` and `showQuestions` in `index.ts`.
`runSequence` is exported for `setup-live`. The lab's sample names stay, and each opens where it does today.
`_fake-questions.ts` loses `readAsked` and `readMarked` or gives them new bodies. A changed answer follows
`changeKind` and `changeTheme` in `review.ts`, which move to where both callers reach them.

**`format-questions`, `format-review`, `format-progress`.** Sections 5 and 6 are the whole brief. `marks.sep`
leaves `questions.ts`, and `marks.fix` leaves `Marks` once `progress.ts` stops using it.

## 8. The records

Seven tests screen a choice (`planning-a-system.md`). Three choices meet one or more. `format-draw` writes each
file below, word for word, in its first commit. Records 0025 to 0027 aren't edited.

`docs/decisions/0028-setup-asks-the-terminal-for-its-background-color.md` (an outside dependency, and it
reverses part of 0026):

```markdown
# Setup asks the terminal for its background color

## Status

Accepted. Supersedes the Ground and Text parts of 0026.

## Context

0026 never asked the terminal, so on a ground no variable named, every label lost its color. The look
Geoff approved on 2026-12-26 needs the ground.

## Decision

Options: (1) keep 0026, the plainest; (2) ask with OSC 11 and wait a fixed time; (3) the same with a
device-attributes request behind it, whose reply ends the wait.

We pick 3. `openTerminal` returns a promise and asks once, in raw mode, before any screen. The order is
`CAIRN_THEME`, the answer, `COLORFGBG`, then 0026's unnamed ground. The wait ends at the reply or after 1
second. A filter ahead of the key decoder passes typed keys on and drops a late reply. By measured contrast the
answer picks the dark colors, else the light ones, else one ink with bold and underline.
It asks nothing under `CAIRN_THEME`, one ink, plain mode, or 16 colors.

## Consequences

It costs a parser and tests. Undoing it is one option, `query: false`. kitty and tmux answered within
3 ms (`format-draw`, rows 2 and 3). A terminal that answers neither waits 1 second.
```

`docs/decisions/0029-the-screens-of-a-stage-are-one-sequence-with-a-way-back.md` (it cuts across every question
screen and adds to 0025):

```markdown
# The screens of a stage are one sequence with a way back

## Status

Accepted. Adds to 0025, which stands.

## Context

Each question was a view of its own, and Review was the only place an answer changed. On 2026-12-26 Geoff
approved "Esc goes back a question and keeps your answers". GOV.UK's question pages put a Back link on every
question.

## Decision

Options: (1) keep Review as the only way back, the plainest; (2) a loop that handles Esc in
each caller; (3) one runner, `runSequence`, that draws the steps of a stage as one view and holds the answers.

We pick 3. Esc goes to the step before, with every answer kept. A changed answer drops what depended on it, by
Review's rule. A skipped step is skipped going back. Esc never leaves a stage: Welcome and the site questions
are one sequence, and the account choices of `setup-live` are another. The sign-in, Progress, and the endings
have no Esc.

## Consequences

It costs one module and a rule for each new stage. Undoing it means a loop in each caller, which
loses Back. `showSite` replaces `showWelcome` and `showQuestions`. `format-back` row 1 holds the behavior.
```

`docs/decisions/0030-a-lone-escape-waits-100-ms.md` (it amends 0027):

```markdown
# A lone Escape waits 100 ms, and Escape with another key is Escape

## Status

Accepted. Amends the key reading of 0027. The rest of 0027 stands.

## Context

Node waits 500 ms before it calls a lone ESC byte the Escape key. Back makes Escape a key people press often,
and half a second reads as a stall. Node also folds ESC and the next key into one key marked `meta`, so a
quick Esc then Enter would count as Enter.

## Decision

Options: (1) keep Node's 500 ms, the plainest; (2) read the bytes ourselves; (3) keep Node's decoder with
`escapeCodeTimeout` at 100 ms, and treat a key whose `meta` is set, or whose bytes begin with two ESC, as
Escape alone, dropping the other key.

We pick 3. Setup doesn't run over SSH (`setup-live`), so a key's bytes arrive together.

## Consequences

It costs one option and one rule in `keys.ts`. Undoing it removes both. Alt with a letter now acts as Escape,
and no screen uses Alt. On Node 26 a lone Escape arrived after 102 ms, and ESC then an arrow arrived with
`meta` unset, which the two-ESC rule covers (`format-draw`, row 5).
```

Screened out, since each sits in one module and a later commit undoes it cheaply: the colors, the page frame
(title row, stage line, key line), clickable links with their plain-text fallback, and the capture matrix.

## 9. Tests

### The titles guard

The guard of the earlier rounds counts every changed `it(` line, so it can't tell a renamed title from a test
that only gained `async`. `format-query` makes `openTerminal` a promise, which touches most tests. This round's
guard lists the titles that are gone:

```text
git diff <base>...HEAD -- src/tests | grep -E '^-\s*(it|test)\(' | sed -E 's/^-\s*//; s/, (async )?\(.*//' | sort > $T/gone
git diff <base>...HEAD -- src/tests | grep -E '^\+\s*(it|test)\(' | sed -E 's/^\+\s*//; s/, (async )?\(.*//' | sort > $T/came
comm -23 $T/gone $T/came
```

It ran on three past ranges and printed nothing each time (`e5e056901~1...7badc9944`, `5e0e2da97~1...5e0e2da97`,
and `f1e305f65~40...f1e305f65`). On a two-commit repo made for the purpose, where one title was renamed and
another test only gained `async`, it printed the renamed title alone.

Two titles may be replaced, each only if its claim no longer holds, by `format-query` or `format-palette`, with
the new title named in the body:

- 'no variable leaves the ground unknown, and only the marks carry color'
- 'body text carries no color code on any ground'

Every other title keeps its name. A body changes where the screen changed and the claim still holds. The known
ones: the strings `'1 of 4 · Site'` and `'Up/Down choose - Enter continue - Ctrl+C stop'` in the questions
tests, `readValue` in the Review tests (`slice(20)`), the title strings and `/\d more steps? (above|below)/` in
the Progress tests, and the helper `readLook` in the ground tests, which is synchronous today.

### New titles

`grep -rcF` of each of these 61 titles over `src/tests/unit` prints 0 today.

`format-draw`, in `cli-term-draw.test.ts`:

- 'a link measures its shown text and never its address'
- 'each wrapped line closes the styles it opened, and the next line opens them again'
- 'the pieces of one wrapped link share an id'
- 'a tinted span that fits a line is never split'
- 'an address wider than the room breaks at the cell limit and stays one link'
- 'a margin mark repeats on every wrapped line'
- 'a lone Escape arrives 100 ms after it is typed'
- 'Escape with another key in the same read arrives as Escape alone'
- 'Escape then an arrow arrives as Escape alone'

`format-query`, in the new `cli-term-query.test.ts`:

- 'the answer names a dark, a light, or a middle ground by measured contrast'
- 'CAIRN_THEME skips the query, and so do one ink, plain mode, and 16 colors'
- 'no answer ends the wait after 1 second and leaves the ground unknown'
- 'a reply that arrives in two reads is still read'
- 'keys typed during the wait arrive in order after it, and an Escape before the reply stays a key'
- 'Ctrl+C during the wait gives code 130 with the terminal restored'
- 'a reply that arrives after the wait never reaches a question'
- 'the query can be turned off, and then nothing is written before the first screen'
- 'CAIRN_THEME names the ground ahead of the answer, and the answer ahead of COLORFGBG'

`format-palette`, in `cli-term-ground.test.ts`:

- 'every text color holds 4.5 to 1 and every mark 3 to 1 on the grounds its set is chosen for'
- 'the violet is b9a5fb on dark and 6a3cc9 on light, and 256 colors use 147 and 62'
- 'a code span carries the tint and bold, and 16 colors carry bold alone'
- 'a link is violet and underlined, and help is muted italic'
- 'a middle ground writes bold and underline and no color'

`format-frame`, in the new `cli-term-frame.test.ts`:

- 'a title is in capitals with its place at the right end of the same row'
- 'the stage line has four segments, and the current one fills by the share done'
- 'a failed stage draws its segment in the failing color'
- 'a key is bold, its action muted, and three spaces part two keys'
- 'every table value starts at the same column'
- 'a heading is bold with a blank row under it'
- 'ASCII marks draw the stage line and the separators in ASCII'

`format-welcome`, in `cli-term-welcome.test.ts`:

- 'each list opens with a line that ends in a colon, with a blank row under it'
- 'the stages are numbered and the things to have ready are bulleted'
- 'the stage text starts at the label column'

and in `cli-term-draw.test.ts`: 'a window under 60 by 24 shows the callout with its mark on both lines'.

`format-back`, in the new `cli-term-sequence.test.ts`:

- 'Escape on a question goes to the one before and keeps every answer'
- 'Escape on the first question goes back to Welcome, and on Welcome does nothing'
- 'an answer given before shows as the marked choice when its question comes back'
- 'text typed and not entered is dropped on the way back'
- 'a different kind drops the theme and its options, and the same kind keeps them'
- 'a different theme drops its options'
- 'a step that was skipped is skipped on the way back'
- 'the key line names Esc only where Esc does something'
- 'a passed Welcome is erased, and a finished sequence leaves its title, stage line, and answers without keys'

`format-questions`, in `cli-term-questions.test.ts`:

- 'the question name is a heading and its help is muted italic'
- 'one Next line names the questions still to come'
- 'a refused answer shows in a callout with the failing mark in the margin'
- 'a window too short drops the blank row above the title, then the Next line, then the oldest answers'
- 'a list longer than its room scrolls, keeps five choices and the marked one in view, and counts the rest above and below'

and in `cli-term-theme.test.ts`: 'the themes address is one clickable link'.

`format-review`, in `cli-term-review.test.ts`:

- 'Create the site is bold and says Nothing is created before this. beside it'
- 'ten account rows fit 24 rows at 80 and at 60 columns'
- 'an open question folds the far rows into counts above and below'
- 'the key line names Esc only while a question is open'
- 'the theme sample is the last thing a short window drops'

`format-progress`, in `cli-term-progress.test.ts`:

- 'the title row carries the time since the start'
- 'the build stage fills by the share of steps done, and a failure turns it to the failing color'
- 'steps out of room fold into counts above and below the running step'
- 'a step that waits for the owner shows a callout with the waiting mark in the margin on every line'
- 'a failure shows What happened and Left in place beside a failing margin, then What to Do with the command as code'
- 'a stopped run draws its finished steps muted and marks the step that was cut short'
- 'each ending shows the site name as its first row'

## 10. What each goal row prints today

The Shot row's command ran for every sample, and `kitty-headless-shot` exited 0 each time. The counts are
`grep -c` on `s.ansi`.

| Capture | Words | Today |
| --- | --- | --- |
| `welcome`, 80 by 24 | 'Set up a new cairn site' | 1 |
| `welcome` | 'SET UP A NEW SITE' | 0 |
| `welcome` | 'stages:' | 0 |
| `welcome` | 'Have these ready:' | 0 |
| `welcome`, 50 by 24 | '▌' | 0 ('Make the window larger' prints 1) |
| `welcome --query` | 'Set up a new cairn site' | 1 (the flag is ignored today) |
| `welcome --query` | 'rgb:' | 0 |
| `welcome` | 'Esc' | 0 |
| `questions` | 'DESCRIBE THE SITE' | 0 |
| `questions` | 'Esc' | 0 |
| `questions` | 'Next: ' | 0 |
| `questions`, with `CAIRN_THEME=dark` | '38:2:185:165:251' | 0 ('38:2:157:132:236' prints 1) |
| `questions`, with `CAIRN_THEME=light` | '38:2:106:60:201' | 0 ('114:70:207' prints 1) |
| `questions --query` | '157:132:236' | 0 ('140:108:214', the in-between violet, prints 1) |
| `questions --ground mid` | `grep -c '38:2:'` | 1 (the flag is ignored today) |
| `questions`, with `NO_COLOR=1` | '38:2:' | 0, so a screen with no color holds no such code |
| `progress`, in `after.ansi` | 'SETUP STOPPED' | 0 ('Setup stopped' prints 1) |
| `theme` | 'cairn.pub/themes' | 1 |
| `review` | 'REVIEW THE SETTINGS' | 0 |
| `review` | 'Nothing is created before this.' | 0 |
| `progress` | 'SETTING UP YOUR SITE' | 0 |
| `progress-done` | 'YOUR SITE IS SET UP' | 0 ('is set up' prints 1) |
| `progress-failed` | "SETUP DIDN'T FINISH" | 0 |
| `progress-failed` | 'What to Do' | 0 ('What to do' prints 1) |
| `progress-failed` | '→' | 1 |
| `progress-failed` | '▌' | 0 |
| `progress-waiting` | '▌' | 0 |

Greps in the worktree:

| Command | Today |
| --- | --- |
| `ls docs/decisions \| grep -cE '^00(28\|29\|30)-'` | 0 |
| `grep -c escapeCodeTimeout src/lib/cli/term/keys.ts` | 0 |
| `grep -c 'LABEL_WIDTH = 17' src/lib/cli/term/rows.ts` | 0 |
| `grep -c bullet src/lib/cli/term/look.ts` | 0 |
| `grep -cE 'showWelcome\|showQuestions' src/lib/cli/term/index.ts` | 2 |
| `grep -cE 'showSite\|runSequence' src/lib/cli/term/index.ts` | 0 |
| `grep -c 'marks.sep' src/lib/cli/term/questions.ts` | 1 |
| `grep -c 'There is no way' src/lib/cli/term/questions.ts` | 1 |
| `grep -c 'Up to nine rows' src/lib/cli/term/review.ts` | 1 |
| `grep -c 'Nothing is created before this.' src/lib/cli/term/review.ts` | 0 |
| `grep -c 'marks.fix' src/lib/cli/term/progress.ts` | 1 |
| `grep -c NAME_WIDTH src/lib/cli/term/welcome.ts` | 2 |
| `grep -c drawHead src/lib/cli/term/progress.ts` | 3 |
| the pairing command of `format-shots` row 2, on today's list | 127, since today's names pair with no mock |
| `grep -c -F -- '--theme' docs/admin/credentials.md` | 2 |
| `grep -c -F -- '--color' docs/admin/credentials.md` | 1 |
| `node scripts/lab/term-shots.mjs --list \| wc -l` | 127 |
| `ls scripts/lab/term-probe.mjs` | no such file |
| `gh pr view 498 --repo glw907/cairn-cms --json state --jq .state` | `OPEN` |
| `grep -c '^Next: docs/internal/plans/2026-12-26-setup-format-spec.md' docs/internal/plans/2026-12-24-setup-screens-spec.md` | 0 |
| `ls ~/.local/state/cairn-setup-screens/mocks/dark/*.png \| wc -l` | 26 |
| `git grep -l 'showWelcome\|showQuestions' -- src scripts \| wc -l` | 7 |
| `node dist/cli/bin.js --help \| grep -ciE 'setup\|^ +new '`, after `npm run package` | 0, which already holds |

Whole commands: `npm run package` exits 0. `npx vitest run src/tests/unit/cli-term-*.test.ts` passes 87 tests in
7 files. `npm run check:dead-code && npm run check:layers && npm run check:errors` exits 0, and so do
`npm run check:consumers-must` and `npm run check:surface`. `git diff --name-only <base> $(git rev-list
--reverse <base>..HEAD | sed -n 1p)` ran with `HEAD~3` as the base and printed the files of that first commit.

## 11. The captures

`format-shots` replaces the matrix of `scripts/lab/term-shots.mjs`. A capture is `<state>-<look>.png`, with its
`.ansi` beside it.

| Look | Window | How the screens learn the ground |
| --- | --- | --- |
| `dark` | dark, 80 by 24 | the query (`--query`), no variable |
| `light` | light, 80 by 24 | the query, no variable |
| `narrow` | dark, 60 by 24 | the query, no variable |
| `no-color` | dark, 80 by 24 | `NO_COLOR=1` |
| `plain` | dark, 80 by 24 | `CAIRN_PLAIN=1` |
| `narrow-plain` | dark, 60 by 24 | `CAIRN_PLAIN=1` |
| `unknown` | dark, 80 by 24 | nothing, with the query off |
| `mid` | dark, 80 by 24 | `--ground mid`, since `kitty-headless-shot -t` offers only `dark` and `light` |

Sixteen states are this round's: `welcome`, `name` (with the refusal showing), `question`, `theme`, `onetheme`,
`options`, `review`, `review10`, `editname`, `building`, `twelve`, `waiting12`, `failed`, `stopped`, `finished`,
and `small`. A state is captured in a look only where `M/<look>/<state>.png` exists, and `small` is left out of
`narrow`, whose window it would share.

| Look | States | Count |
| --- | --- | --- |
| `dark` | all sixteen | 16 |
| `light` | all sixteen | 16 |
| `narrow` | all but `small` | 15 |
| `no-color` | `building`, `failed`, `finished`, `name`, `question`, `review`, `theme`, `welcome` | 8 |
| `plain` | all but `building` and `name` | 14 |
| `narrow-plain` | `failed`, `finished`, `options`, `question`, `review`, `theme`, `waiting12`, `welcome` | 8 |
| `unknown` | `failed`, `finished`, `question`, `review`, `theme`, `welcome` | 6 |
| `mid` | the same six | 6 |

That is 89 captures. A list of the 89 names went through the pairing command of `format-shots` row 2, and it
printed 0: every capture has its mock. The lab runner gains the samples the list needs, such as Review with ten account rows and
Progress with twelve steps. The other ten states of `M` (`address`, `attention`, `checking`, `domains`,
`expired`, `nodomain`, `records`, `resumed`, `signin`, `switchoff`) are `setup-live`'s.

A grader reads one capture beside its mock, as two separate images, with sections 1, 5, and 6 of this file. A
difference in layout, a mark, a color role, or a word of section 5 is `STRUCTURAL`. Sample data that differs
from the mock's, and anything section 6 lists as a mock's error, is neither. The link, the countdown, and the
sign-in parts of `building`, `waiting12`, and `finished` are `setup-live`'s and are not findings.

The look that `term-look` offered (pull request 498, never merged) left 27 cosmetic findings open. The design
answers these: answered rows now drop oldest first, the themes address is underlined, "Create the site" is
bold, the blank row above Review's title follows the drop order, the too-small screen is a callout, and a step
cut short has a bold label. Three stay open for the graders to read again: `◐` draws small in some fonts, the
sample's note touches the sample's bottom edge, and "Map detail doesn't appear in the sample." shows on the
Ink color question.

## 12. The edits to `setup-live`

`format-live` makes these and no others. `L` is `docs/internal/plans/2026-12-25-setup-live-spec.md` and `R` is
`docs/internal/plans/2026-12-25-setup-live-research.md`. Each "find" is on one line of its file, and
`grep -cF` of it prints 1 today, and of its replacement 0.

| # | File | Find | Put in its place |
| --- | --- | --- | --- |
| 1 | `L` | `nine records (0028 to 0036 today)` | `nine records (0031 to 0039 today)` |
| 2 | `L` | `the next free numbers, 0028 to 0036 today:` | `the next free numbers, 0031 to 0039 today:` |
| 3 | `L` | `words 'Sign in to Cloudflare'` | `words 'SIGN IN TO CLOUDFLARE'` |
| 4 | `L` | `words 'Choose a domain'` | `words 'CHOOSE A DOMAIN'` |
| 5 | `L` | `words 'is live'` | `words 'YOUR SITE IS LIVE'` |
| 6 | `L` | `words 'Continue setting up'` | `words 'CONTINUE SETTING UP'` |
| 7 | `L` | `against research 8 and the look you approved.` | `against research 8 and the mocks of research 8, "The page".` |
| 8 | `L` | ``They hold that `term-look` and `term-close` `` | ``They hold that `format-look` and `format-close` `` |
| 9 | `R` | `Records run to 0027 today.` | `Records run to 0030 today.` |
| 10 | `R` | `53 or a record newer than 0027 changes nothing` | `53 or a record newer than 0030 changes nothing` |
| 11 | `R` | `--head worktree-term-look --json number --jq length     1` | `--head worktree-format-look --json number --jq length   1` |
| 12 | `R` | `ls docs/decisions \| grep -cE '^00(2[89]\|3[0-6])-'` (the file has plain pipes) | `ls docs/decisions \| grep -cE '^00(3[1-9])-'` |
| 13 | `R` | ``Stage line `2 of 4 · Accounts`. Title "Sign in to Cloudflare".`` | ``Title "SIGN IN TO CLOUDFLARE", with `2 of 4 · Accounts` at the right end of its row.`` |
| 14 | `R` | ``- Keys: `Enter new code · Ctrl+C stop`.`` | ``- Keys: `Enter new code   Ctrl+C stop`. The sign-in has no Esc.`` |
| 15 | `R` | `title "Choose a Cloudflare account"` | `title "CHOOSE A CLOUDFLARE ACCOUNT"` |
| 16 | `R` | `title "Choose a domain"` | `title "CHOOSE A DOMAIN"` |
| 17 | `R` | `Finished. Title "{site name} is live".` | `Finished. Title "YOUR SITE IS LIVE". The first row is "Site name  {site name}".` |
| 18 | `R` | `- Heading "What setup left in place".` | `- Heading "What Setup Left in Place".` |
| 19 | `R` | `- Heading "Needs attention", only when` | `- Heading "Needs Attention", only when` |
| 20 | `R` | `Resumed. Title "Continue setting up {site name}". Lines:` | `Resumed. Title "CONTINUE SETTING UP". The first row is "Site name  {site name}". Lines:` |
| 21 | `R` | ``Keys: `Enter continue · Ctrl+C stop`.`` | ``Keys: `Enter continue   Ctrl+C stop`.`` |
| 22 | `R` | `A failed step shows "What happened. What setup did. Left in place. What to do."` | `A failed step shows the rows "What happened", "What setup did", and "Left in place" beside a failing margin, then the heading "What to Do".` |
| 23 | `R` | `holds the default endpoints, opens the terminal, shows the screens in order,` | ``holds the default endpoints, awaits `openTerminal`, shows `showSite` and then the other screens in order,`` |

Four more edits aren't a phrase for a phrase.

Edit 24, the record numbers in `R`. Each record number from 0028 to 0036 becomes the number three higher, in the
nine file names of section 9 and in the five lines that cite a record by number (341, 998, 1007, 1246, and 1397
today). One command does it, highest first so that no number is moved twice:

```text
sed -i -E 's/\b0036\b/0039/g; s/\b0035\b/0038/g; s/\b0034\b/0037/g; s/\b0033\b/0036/g; s/\b0032\b/0035/g; s/\b0031\b/0034/g; s/\b0030\b/0033/g; s/\b0029\b/0032/g; s/\b0028\b/0031/g' docs/internal/plans/2026-12-25-setup-live-research.md
```

It ran on a copy and changed 14 lines, after which `grep -cE '\b00(28|29|30)\b'` printed 0 (6 today). Run it
before edits 9 and 10, which write `0030` on purpose.

Edit 25, in `R` section 13. Under the line that edit 11 changed, the check for `worktree-term-close` stays, and
one line is added below it:

```text
gh pr list --state merged --head worktree-format-close --json number --jq length  1
```

In the paragraph under those checks, "`term-look` merged, which is" becomes "`format-look` merged, which is".
`grep -cF` of the first prints 1 today.

Edit 26, in `L`. Under the bullet of "Every task" that begins "- Each new module in `src/lib/cli/term/` is
exported", add this bullet:

```markdown
- Each screen follows research 8, "The page", which round `setup-format` built. The title row, stage line, key
  line, heading, callout, link, and code span come from `rows.ts` and the look, and no screen draws its own.
  `openTerminal` returns a promise.
```

In the prose of `live-screens-accounts`, after the sentence that ends "and for the account and domain.", add:
"The account, the domain, and the address are one sequence on `runSequence`, so Esc goes back within the
Accounts stage and never out of it." In its goal table, the row that begins `| 8 | Checks, Pages` becomes row 9
(the first of two such rows in the file, at line 669 today), and this row goes in above it:

```text
| 8 | Back | in `src/tests/unit/cli-term-choose.test.ts`, titles 'Escape on the address goes back to the domain and keeps it', 'Escape on the first choice after sign-in does nothing', 'an account that was not asked is skipped on the way back' (Revert proof) | no file | 1 each, and all pass |
```

Edit 27, in `R` section 8. This subsection goes in above "### Welcome":

```markdown
### The page

Round `setup-format` built the page every screen shares, and its research file
(`docs/internal/plans/2026-12-26-setup-format-research.md`, sections 1, 5, and 6) holds the rules. In short: a
title in capitals with the place at the right end of its row, and never the site's name in it; the stage line
under it; a section heading in Title Case; a muted label and a value at one column; a callout with a mark in
the margin, amber for what needs the owner and red for a failure or a refused answer; a link on a line of its
own, clickable; a sign-in code or a command as a code span; and a key line with three spaces between keys. The
mocks in `~/.local/state/cairn-setup-screens/mocks` bind layout, marks, and color for every screen of this
round, and this section binds the words. Where a mock is wrong, that research file's section 6 says so.

The account, the domain, and the address are one sequence on `runSequence`. Esc goes back one choice and stops
at the first choice after the sign-in. A choice that wasn't asked is skipped going back. The key line of a
choice is `↑↓ choose   Enter continue   Esc back   Ctrl+C stop`, without `Esc back` on the first. A list longer
than its room scrolls, with `↑ n more` and `↓ n more`. The sign-in link and the link of a waiting step are
clickable links, and the sign-in code and each command are code spans. A waiting step's sentence and the notice
about old records each sit in a callout with the amber mark.
```

After these edits the `Status:` line of `L` is unchanged, and `L` stays inside its word limit of 9,300 (7,993
today, by `grep -v '^ *|' <L> | wc -w`). `claude-chain-stops <L> --repo glw907/cairn-cms` prints the same three
lines as today:

```text
live-look: Ask, then live-unhide
live-run: Ask, then live-docs-setup, live-docs-credentials, live-unhide, live-paths
live-paths: Ask, then nothing
```

The longest goal of `L` is 2,662 characters today, against a limit of 8,000. The goal-size command, with a
fence written as three `x` so that this file can hold it (put three backticks for each `xxx`):

```text
awk '/^xxxtext/{n=0;f=1;next} /^xxx/{if(f)print n;f=0} f{n+=length($0)+1}' <L> | sort -n | sed -n '$p'
```

Counts that the insertions move: `grep -c 'cli-term-choose.test.ts' <L>` goes from 1 to 2, `grep -c runSequence`
from 0 to 1 in `L` and from 0 to 1 in `R`, `grep -c '^### The page' <R>` from 0 to 1, and
`grep -c worktree-format-close <R>` from 0 to 1. `grep -cE '\b00(28|29|30)\b' <R>` goes from 6 to 2, the two
lines of edits 9 and 10.

No row of `live-flow`, `live-shots`, `live-look`, or `live-unhide` changes. Their rows name research 8, which
these edits bring up to date, and `showWelcome` and `showQuestions` appear in no row.

## 13. Docs

Round `setup-format` changes one published page.

`docs/admin/credentials.md`, lines 156 to 174, under "## Set how cairn prints in a terminal". Its table rows are
`CAIRN_PLAIN` (161), `CAIRN_THEME` (162), and `COLORFGBG` (163). Its order list reads "1. The `--theme` flag. 2.
`CAIRN_THEME`. 3. `COLORFGBG`. 4. Dark." Line 174 says "Body text uses your terminal's own foreground color, so
it reads on any background." The section is wrong before this round: no command under `src/lib/cli` takes
`--theme` or `--color` (a grep for either prints nothing), and the last step hasn't been "Dark" since record
0026. `format-query` rewrites the section to match the code at its final commit: the order is `CAIRN_THEME`,
the terminal's answer, `COLORFGBG`, then a look that holds on either ground. It names no flag the command
lacks, and it doesn't present `cairn new` as available.

The searches, with their counts:

- `git grep -n -E 'CAIRN_THEME|COLORFGBG|CAIRN_PLAIN|NO_COLOR' -- docs/admin docs/editors skills README.md`
  prints 6 lines, all in `docs/admin/credentials.md` (161, 162, 163, 168, 169, and 172).
- `git grep -n -E "\-\-theme|\-\-color always" -- docs/admin docs/editors skills` prints those lines again (161,
  167, and 172), plus five in `skills/cairn-styling-public-pages/references/checking-a-theme.md` and one in
  `theme-directory.md`. The six are the theme viewer's own option and are dismissed.
- `git grep -c -i -E "background color|terminal's background|no back key|Esc(ape)? (goes )?back|60 columns" --
  docs/admin docs/editors skills` prints `docs/admin/credentials.md:2`, the same section.
- `git grep -n -E "Set up a new cairn site|Describe the site|Review the settings|Setting up |is set up|Setup
  stopped|Setup didn't finish|Create the site" -- docs/admin docs/editors skills` prints 7 lines, in
  `before-you-start.md`, `create-your-site.md` (80 and 142), `is-it-working.md`, and `set-up-with-an-agent.md`
  (108, 158, and 159). None describes a screen of this round: each is about the deleted wizard or another
  subject.
- `cairn new` is named on 15 pages, each under a rebuild note. No page cites records 0025 to 0027.

Three pages describe the deleted wizard where the new screens differ. `docs/admin/setup-recovery.md` lines 41
and 79 and `docs/admin/set-up-with-an-agent.md` line 159 give exit code 2 for Ctrl+C, where the screens return
130. `docs/admin/create-your-site.md` lines 32 and 142 describe the old Welcome and the old stop messages.
`setup-live` rewrites all three, and the closeout carries the finding on.

## 14. The backlog and the closeout

The milestone is `setup design`. Its open items were read against the code at the commit above: #811, #807,
#808, #792, #560, #553, #461 (which absorbs #354), #462, #463, #464, #453, #405, #355, #356, #349, #400, #468,
#408, #469, #470, #473, #422, #424, and #397. The other open `cairn-setup` items were read too: #388, #389,
#393, #437, #402, #841, #842, #843, #845, #457, #456, #435, #428, #395, #383, #290, and #706.

Verdict: keep, for every one. This round finishes none of them, since it changes how the screens look and adds
Back, and each item is about what setup does. `setup-live`'s own verdicts stand as its research 12 gives them.
#464 and #845 are still listed open because the `setup-screens` closeout hasn't run, and that closeout lands
them.

`check-backlog --due` prints items, so a full sweep is due, in a separate session.

`claude-chain-closeout` refuses the `setup-screens` spec today: `term-look` has no merged pull request, and 498
closes unmerged. The session that approves this spec first replaces the `term-look` section of that spec with a
note that `format-look` takes its place, sets its `Stops:` line to `none`, and points its `Next:` line here. On a
copy edited that way, each of the 13 tasks left has a merged pull request.

The closeout files or carries:

- Each grader finding that `format-shots` leaves open, from its findings file.
- The three stale pages of section 13, for `setup-live`.
- From the `setup-screens` handover: Ctrl+C doesn't yet reach a running step's child program; the test
  `scripts/catalog/archive.test.mjs` fails now and then in CI; and the container that `kitty-headless-shot`
  uses runs a Fedora release past its support end.
- The tint's contrast on a dark ground, if Geoff wants it stronger.
- `docs/STATUS.md`: the next action becomes `setup-live`.

## 15. Minutes, CI, and the launch

### Minutes

`task-report --repo cairn-cms`, for 2026-11-26 to 2026-12-26, over 226 pull requests: the planned path has a
median of 80.0 minutes and a 90th percentile of 90.0, and the actual path 62.0 and 140.0. Actual over planned is
0.9 at the median and 1.7 at the 90th percentile. Local gates take 26.0 and 58.8, and CI on the pull request
41.5 and 102.7. Planning misses came in 91 of the 226, most often a file list (46), a mechanism (39), or a stale
fact (35).

The `setup-screens` tasks, planned and actual: #485 75 and 54, #488 50 and 50, #490 50 and 35, #491 75 and 84,
#492 85 and 46, #493 70 and 36, #494 65 and 58, #495 75 and 140 with four fix rounds, #497 30 and 30. Their
changed lines outside tests ran from 24 to 396.

| Task | Minutes | Why |
| --- | --- | --- |
| `format-draw` | 75 | the probe, two small modules, and the key rule, like #493 |
| `format-query` | 80 | an async opener that touches every test, and a docs page |
| `format-palette` | 60 | one module |
| `format-frame` | 85 | four screens adopt it, and many test bodies move |
| `format-welcome` | 45 | each change is named |
| `format-back` | 85 | a new module and seven callers |
| `format-questions` | 80 | like #491 |
| `format-review` | 65 | like #494 |
| `format-progress` | 85 | like #492, with three endings |
| `format-shots` | 85 | 89 captures, a grade, a fix round, a second grade; #495 took 140 |
| `format-live` | 45 | each edit is named |
| `format-close` | 30 | like #497 |
| `format-look` | 30 | like `term-look` |

The sum is 850. The longest path is every task but `format-live`: 805. A usage point is about 32 planned
minutes, so the round spends about 27 points.

### CI on `main`

The newest completed push runs of `test`, `design`, and `e2e` passed on 2026-12-26. The job `theme-catalog` of
`test.yml` has a limit of 40 minutes, and 80 percent of that is 32. Its last ten runs took 31.3, 31.1, 31.4,
29.4, 24.3, 29.6, 26.8, 27.2, 36.0 (a failed run), and 21.1 minutes, so launch check 3 fails on it. The `test`
job took 14.4 to 21.6 of 30 minutes and `e2e` 9.6 to 14.9 of 40. The scheduled workflow `tsgo` last completed
on 2026-12-21, as a failure. Neither touches what this round changes.

### The denials log

The log's last 30 days hold 27 rows for cairn-cms. The refused forms were `pkill`, `kill <pid>`, `claude stop`
from a task session, a command wrapped in `timeout`, `git restore --source`, a hand edit of a `task-score`,
`git checkout --detach origin/main`, `gh pr merge`, `mktemp -d /tmp/...`, `grep ANTHROPIC`, and a `curl` with a
browser's user agent. No command in the spec uses one. `$T` is under `$HOME/.cache/cairn-tmp`, tmux ends its own
server, and no command is wrapped in `timeout`.

### The Ask-only list

The repo's list holds 30 globs. None matches `src/lib/cli/**`, `scripts/lab/**`, `src/tests/**`,
`docs/decisions/**`, `docs/admin/**`, `docs/internal/plans/**`, `CHANGELOG.md`, or `MIGRATION-NOTES.md`, so no
task of this round changes an Ask-only path.

## 16. Where this file leaves the design, and what wasn't run

- The label column: 17, by the mocks, where the design's note says 18 (section 6).
- The depth rule: asked at 256 colors and up (section 7).
- Esc then an arrow isn't a `meta` key in Node, so the rule also names two ESC bytes (section 2).
- The ground has a `mid` value apart from `unknown` (section 7).
- The probe sits in `format-draw`, the first task, as the design says ("the first building task probes it"),
  and not at the head of the query task (section 2).
- `setup-live` named records 0028 to 0036. This round takes 0028 to 0030, so they become 0031 to 0039.
- The sources: OpenStack's page has no rule for all capitals, man-pages(7) states none, and Ghostty's reference
  has no row for DA1. Section 3 cites each only for what it says.
- The close checklist runs in `format-close`, before the Ask task, where the process puts it in a chain's last
  task. The Ask task changes one file, so that merging it means only "the look is approved".

Not run: `npm run check:docs-gate` whole (in the copy it stops at `check:symbols`, which needs the repo's
tags); a fresh reader's read of the spec, `register-check`, and `docs-fact-checker`, since this session could
start no other; the weekly usage read; and the query in Ghostty.

# Survey round: proof

Each task of `2026-12-22-survey-spec.md` that works on a scratch branch adds its section here. The theme itself stays on those
branches until the look is approved.

## survey-chrome

Scratch 1: d44d3a00e4fe9eb08d2f8b5ee7f6fa0fc93e7647

The folder starts as a copy of Waymark's. The tokens, the two options, the fonts, the manifest, the header, the collar, and the
layout sheet are Survey's. The home, archive, post, and error views are still Waymark's markup, and later tasks replace them.

What the chrome still differs in, beside each crop. The builder wrote these after looking at both images, and they are no grade.
Everything outside the header and the collar is left out.

| Crop | What still differs in the chrome |
| --- | --- |
| `home-light-1440` | matches, but for a row 40px wider, since the crop is a 1400px panel. The contour lines stretch to that width |
| `home-light-390` | The collar's links sit 1px lower, because each link's box is 24px tall for the target size. The rest is the crop's own 1px panel edge |
| `error404-dark-390` | The collar's links sit 1px lower, as above. The header matches. The frame predates the last two scratch commits, which change nothing the header or the collar draws at rest |

Devices and values:

- The header draws the fourth contour line from 768px up. The approved home crop has four lines at desktop, and every phone crop has three.
- The header's links are 44px tall and as wide as their labels, and its toggle is 44px square, inside the mockup's 60px and 52px bands. The
  toggle's glyph stays 16px on the column's edge.
- No contrast value was tuned. `audit` passed with Survey's own hexes, each written as the `oklch()` that converts back to it.
- `ink` sets the primary pair alone. The call-to-action button reads that pair through `var()`, so it follows the ink with no token of its own.
- No token gives the year rule its color yet. It is full-strength brown, `--survey-contour`, under `survey-sheet`, and the `base-300` hairline
  under `trace`. `--survey-rule-ink` switches the same way, but it holds the 70 percent mix. So `survey-home` needs a relative color from
  it, or a fifth token.
- The gate ran with `TMPDIR=/var/tmp/cairn-survey`. With the round's `$HOME/.cache/cairn-tmp`, `test:emit` fails in
  `.claude/skills/cairn-writing-docs/evals/run.test.mjs`, whose fake home then sits under the real `~/.claude`. Every other run used the
  round's folder.

## survey-home

Scratch 2: 0869af3456fd04cb62948c656969a1835a74c926

The home page, the archive, and the entry row are Survey's. `Home` and `Archive` draw one list, `ArchiveIndex.svelte`, which holds the
label, the tag filter, the years, and the pager. `date.ts` prints the long date.

What still differs beside each crop. The builder wrote these after looking at both images, and they are no grade. The header and the
collar are `survey-chrome`'s.

| Crop | What still differs |
| --- | --- |
| `home-light-1440` | The second line under the headline is gone, as ruled, so everything below sits 69px higher. The list has the frame's 13 entries. `Latest` and the date sit 1px closer. The rest lines up within 1px |
| `home-light-390` | The second line is gone, as ruled, and the frame's excerpt runs a line longer. `Read the post` sits 1px closer to the excerpt and 2px further from the rule below |
| `archive2-light-1440` | The column is `home`'s 632px where the crop's is 600px, so the rules and the pager run wider. The rules and rows line up within 1px |
| `trace-light-1440` | The headline is 2.6rem where the crop's half-width panel set 2.2rem, the column is wider, and the second line is gone. Every rule is a solid hairline, the years are ink, and no triangle shows |

Devices and values:

- No fifth token was needed. The year rule takes `--survey-rule-ink` at full strength, and a row rule takes `pow(alpha, 1.676)` of it, through
  CSS relative color. That turns the 70 percent mix into the mockup's 55, and leaves the opaque `trace` hairline opaque.
- `site.css` gains `.survey-label` and `.survey-link`, the label over a list and the underlined link. `survey-post` can use both for
  `Related posts`, the news label, and `All news`.
- `.site-main` opens with 28px of air where it had 40px, which is the post crop's. The home page and the archive add their own. The post and
  error pages moved up 12px with it, and `survey-post` replaces both.
- `Read the post` and the pager's links are 44px targets, and negative margins keep the mockup's spacing around them.
- Choosing a tag hides the lead, the years, and the pager, as Waymark does.
- An empty description opens on the site's name. A site whose config has no `description` key doesn't get that far: the engine fills in
  "A cairn site." first (`src/lib/stock/site.ts`), and the `tagged` frames show that sentence.
- `ArticleView` still prints the short date. It is `survey-post`'s.
- No contrast value was tuned.

## survey-post

Scratch 3: e9163f2ef83699075ffdfdf04cabc13bce926882

The post page, the news list on a site with a `home` page, and the error page are Survey's. The prose rules sit in `theme.css`, in the
`components` layer after the stock sheet, since the theme contract allows no extra CSS file.

What still differs beside each crop. The builder wrote these after looking at both images, and they are no grade. The header and the
collar are `survey-chrome`'s.

| Crop | What still differs |
| --- | --- |
| `post-light-1440` | The column is 632px where the crop's is 600px, so the hero is 19px taller and lines break later. A line that holds a note's number keeps the paragraph's line height, where the crop's grows by 3px. In the code, the variable name is ink because the highlighter gives it no color class, and the quote marks take the punctuation color, which is ink. Each note ends in a link back to the text |
| `post-dark-1440` | As in light mode. The hero stays light, because the frame's picture is a fixed image where the crop's was drawn in the theme's colors |
| `post-light-390` | The frame carries the full post, where the crop's is a short one with no hero. The title, the meta line, the quotation, and the code block match in size and spacing. A code block that scrolls shows a soft shadow at its cut edge |
| `error404-dark-390` | matches, but for a curly apostrophe and the frame's 40px of extra height |
| `error404-light-1440` | The triangle and the number are centered over the sentence. The crop sets them 60px to the left, because its desktop rule caps the number's box without centering it, and its own phone crop centers them |

Devices and values:

- `cairn-code-punct` is now a Survey token, set to the body ink, as the mockup's code has it.
- An ordered list uses the browser's numbers in brown. A list that starts past one now counts from its own number.
- The notes sit under a dashed rule when the author drew none above them.
- Under `trace`, the 404 page drops its contour lines with the triangle, since that option's label keeps contour lines in the header only.
- The 404 page's button draws 36px tall, as the mockup does, inside a 44px target.
- `site.css` gains `.survey-more`, `.survey-title-link`, and `--survey-row-rule-ink`, which the home page and the entry row now share. The home
  frames are the same pixel for pixel at 390 and 1440 in light mode.
- The directives inherit Spectral from the article until `survey-directives` styles them.
- No contrast value was tuned. The twelve fast rules of `check:theme` pass, with eight `audit` notes at 0 unmeasured.
- The gate ran with `TMPDIR=/var/tmp/cairn-survey`, as in `survey-chrome`.

## survey-directives

Scratch 4: 84c6a78c408b68bb2fb6d4e28ae0d59e03bf92be

The ten directives are Survey's. Two renderers call the stock build and rearrange what it returns: a callout opens on a glyph, and a video
names its platform in the caption row. The rest is CSS. `icons.ts` holds outlines that read when filled, with every name Waymark's has.

What still differs beside each crop. The builder wrote these after looking at both images, and they are no grade. The header and the
collar are `survey-chrome`'s.

| Crop | What still differs |
| --- | --- |
| `directives-light-1440` | The column is 632px where the crop's is 600px, so the video panel is 18px taller. The flag stands on a line of its own, because the icon directive is a block, where the crop sets it inside a sentence. Both questions start closed, where the crop opens the first. The buttons are 44px tall, for the target size, where the crop's are 42px |
| `directives-dark-1440` | As in light mode |

Devices and values:

- `cards` follows research 4.4: a 1px edge, no fill, the title in Spectral 500, and the text in Karla, muted.
- An alert's title is still a heading, run into the first paragraph. Its icon is hidden, one the author names included.
- An icon name outside Survey's set gives a callout its tone's glyph, since a renderer sees only the theme's icons.
- Buttons written one after another share a row while they fit, and stack below that.
- Under `trace`, the video panel loses its contour lines with the triangles, as the 404 page does. A callout's points keep their
  indent with no triangle.
- daisyUI's `.alert` sits in the utilities layer, which outranks the components layer whatever the selector. So the alert's box is styled in
  the utilities layer, where it also undoes daisyUI's `place-items`, which had narrowed the body to its content.
- A block nested in an alert keeps its glyphs in its own colors. No page here nests one, so a probe page outside the repository showed it,
  at 320 and 1440 in light mode.
- `site.css` gains `--survey-block-rule-ink`, the 60 percent rule inside a callout and around a question. The 1.4em around a pull quote
  and the 17px around a video replace the figure's 28px.
- The conformance page showed three faults the mockups' content hides, and each is fixed: a glyph nested in a callout filled the column, a
  boxed block touched the callout's title, and a long point didn't hang. The 320px frame showed a fourth, a pointer's arrow alone on a line.
- Lucide's shapes (ISC License) are behind ten of the eleven icons. The snowflake is Survey's.
- No contrast value was tuned. The alert's inks and links on its ground measure 5.71 or more in both modes. `check:theme`'s twelve fast
  rules pass, with eight `audit` notes at 0 unmeasured.
- The post and home frames at 1440 in light mode are the same pixel for pixel as before this task.
- The gate ran with `TMPDIR=/var/tmp/cairn-survey`, as in `survey-chrome`.

## survey-suite

Scratch 5: e94cfd974782675c96830d2ace4265252bb0f069

The showcase's end-to-end suite serves Survey on a fourth server, at `E2E_PORT + 6`, and `survey-visual.spec.ts` captures four pages in it
at 320, 390, 768, 1440, and 2560, light and dark. The gate map, the regenerate dispatch in `e2e.yml`, and the theme lists in the tests name
Survey. `survey-drift.yml` compares its source colors with the design repository each Monday. No theme file changed.

For the tasks after this one:

- **`survey-baselines` must list its images.** `scaffold-showcase-equal.test.ts` fails on any showcase file that
  `examples/showcase/scaffold-exceptions.json` doesn't name, and the regenerate bot commits only images. So each of the 40 baselines needs a
  row there, with the reason Pennant's rows give, and the gate stays red until they have one. Research 2.1 dismissed that file from a check
  that doesn't read it for strays.
- Pennant's and Survey's specs share their widths, color schemes, and four pages through `e2e/theme-visual.ts`, and one helper in
  `playwright.config.ts` writes both servers. Pennant's test titles and image names are the same. On this machine 28 of its 40 images differ
  from CI's, by the same pixel counts before and after the change.
- `survey-visual.spec.ts` passed 40 of 40 on the scratch commit. An earlier run against its own images, before the sharing, also passed 40.
  Those images were deleted, since CI's are the canon.
- The gate ran with `TMPDIR=/var/tmp/cairn-survey`, as in `survey-chrome`.

## survey-grade

Scratch 6: 3d247e4703f7455116420627c9600e403d016885

Bar: STRUCTURAL 12, COSMETIC 10, on Waymark's home page against `home-light-1440`

Round 1: PASS, STRUCTURAL 0, COSMETIC 6, scratch 89f4975e6d35b4a302714416caf9a97992117603
Round 2: PASS, STRUCTURAL 0, COSMETIC 8, scratch 3d247e4703f7455116420627c9600e403d016885

Svelte: accept, open 4
A11y: fix, open 6

Two visual graders read all eleven crops, and 320, 768, and 2560, one in each round. The first proved its bar before round 1 by failing
Waymark's home page, with nothing in its brief to say the page was a test. The second knew nothing of the first's findings. The counts are
theirs. Nothing in the theme changed after round 2.

The Svelte and accessibility readers read the whole theme before round 2, with 14 and 16 findings, and then twice more after fixes. Their
last read was `b6f44be08`. The one commit after it makes the two call-to-action buttons the same height, by a padding rule. The builder saw
that fault in the first round 2 frames, and stopped the grader before it had reported, so the round was graded once, on the fixed commit.

**The open A11y finding marked BLOCKING needs Geoff.** A caution alert and a note alert differ only by color, because the approved mockup
draws neither with an icon. Showing the icon, or opening a caution with the word "Caution:", changes the approved look, so neither was done.

Fixed between the rounds:

- The site name sat 1px higher than the mockup's. A faint shadow showed at the right edge of a table and a code block that don't scroll. The
  call-to-action buttons drew 44px tall and are now the mockup's 42px, inside a 44px target.
- The tag filter covers the lead post, announces how many matched, and keeps the heading order. The count beside `Archive` now includes the
  lead, as the mockup's "8 entries" over a lead and seven rows does. A site whose only post is the lead draws no empty archive.
- The header marks one menu link at most, whatever slash an address ends in. Beside a `home` page it marks the archive's link on the
  archive, where it had marked the home link. Its toggle follows a system that changes color scheme.
- The 404 page has a skip link. A callout says "Tip:" or "Warning:" to a screen reader. A title link underlines on hover and focus. A focus
  ring in the header no longer crosses the letters. A pressed button keeps its label's color, and forced colors keep the buttons' shapes.
- Contrast: the light contour lines went from 0.28 to 0.26 opacity, so a muted menu label over one went from 4.46 to 4.56.

Every open finding is a line of `findings.txt`, for the look page. Two of the graders' own are the approved design or its nearest form: the
blue-tinted label on a filled button is the `ink` option's color from research 5.2, and the 404 page follows the phone crop's centering.
Two more come from the engine's highlighter, which gives a variable no color class and gives quote marks the punctuation class.

The gate ran with `TMPDIR=/var/tmp/cairn-survey`, as in `survey-chrome`.

## survey-baselines

Scratch 7: 2dd343bb28fa824a2cc69e8ee8b8a3dfa8a81531

The manifest has Survey's three catalog screenshots, taken by the headless viewer under the default options. The regenerate
dispatch (run 51364926447) committed 40 Survey images and no others, so nothing went back to `origin/main`'s copy.
`scaffold-exceptions.json` names each of the 40, as `survey-suite` asked. The plain `e2e` dispatch (run 51367447976) passed on the
`Scratch 7` commit with no retries. No view, style, or token changed, so `findings.txt` is as `survey-grade` left it.

Notes for `survey-look`:

- The screenshots' header reads "Waymark", the showcase's site name, because the viewer renders its standard content. Pennant's show
  a demo society's name.
- The gate ran with `TMPDIR=/var/tmp/cairn-survey`, as in `survey-chrome`.

## survey-look

Look: /var/home/glw907/.local/state/cairn-survey/look/index.html, scratch 2dd343bb28fa824a2cc69e8ee8b8a3dfa8a81531

The page holds 220 frames, the 11 mockup crops paired, and the 18 open findings. It lives outside the repository, on `pavilion`. No
scratch branch changed, and nothing was published.

- The `tagged` frames open on "A cairn site.", which the engine fills in for a config with no `description` key. So no frame shows a
  headline that is the site's name, which takes an empty description. None shows one over 80 characters either, since `frames.mjs` sets none.

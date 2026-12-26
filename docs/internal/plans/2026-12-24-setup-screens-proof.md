# Setup screens: proof

## term-shots

`scripts/lab/term-shots.mjs` photographs every setup screen in a real kitty window, 127 captures in all. Graders who
didn't build the screens read the images against the mockups, the inline exemplars, and the checklist of research 5.

### First grade

Two structural findings, and no row an exemplar won.

| Line | End |
| --- | --- |
| `STRUCTURAL \| theme-60-dark-novar` At 60 columns the top of the screen scrolls out of the window, so "1 of 4 · Site" and the Site name row are gone. Also in the option questions and AI crawlers at 60. | Fixed by `d4ec73557`. The stage line is part of every question's drawing. |
| `STRUCTURAL \| progress-stopped-80-dark-named` "Run the first deploy" was running at Ctrl+C, and the stopped screen gives it the mark of a step that never began. Also in every other `progress-stopped` capture. | Fixed by `d4ec73557`, which puts a line under the step. `718dc3077` reworded it to "This step may not have finished.", since setup doesn't wait for the work it cuts short. |

### Second grade

One structural finding, which the first fix caused, and no row an exemplar won.

| Line | End |
| --- | --- |
| `STRUCTURAL \| options-organization-60-dark-novar` The chosen theme is never named. The screen goes from the stage line straight to "Colors", though the spec says a kind with one theme "names the theme". | Fixed by `8f334e445`. The oldest answers go first and the latest stays. |

The spec allows one fix round. This second fix went in because the first one caused the fault. A fresh grader then read
the setup questions again and found nothing structural.

### Changes after the last grade

The branch reviews asked for these. Tests cover each one, and the captures were taken again.

- Ctrl+C leaves no key hints behind on Welcome, the questions, or Review.
- Review's account labels share the site labels' column, as two second-grade lines asked.
- With color turned off, the theme questions say "Setup isn't using color, so there's no sample."

### Checklist rows with a written reason

Research 5 gives these three rows their reason before any grading. Their screens are held for the round that wires
the accounts and the build.

- Resume: held for that round.
- The warning at the point of commitment: held for that round.
- The finished screen: held for that round.

## term-look

The page is `~/.local/state/cairn-setup-screens/look/index.html`, a local file that nothing publishes. It shows the 127 captures, taken again from `main` at `0792463e`, with the eight inline exemplar images beside the progress screen.

Merging this pull request approves the look. To send it back, say "Send back" and what is wrong. A fresh session then starts a fix from your words. Once you merge, the next round's first task records each screen's exact text in a test.

The redraw after a resize is proven on kitty only. To try the screens in Ghostty, run `npm run package` in a checkout, then `node scripts/lab/term-screens.mjs theme`.

### Open findings

`findings.txt` holds 32 lines from the second grade and the re-read after it. 5 are fixed in these captures and 27 are open. Each open line follows with its reason.

- `COSMETIC | options-map-80-dark-named | All the answers so far vanish, though about three rows stay empty at the bottom; nothing says the options belong to Survey, and the rows come back on AI crawlers. Also options-ink at 80 and options-map, options-ink, theme at 60. Fix: drop answered rows one at a time, oldest first, so Theme stays longest.`
  Partly fixed: at 80 columns the kind and theme now stay, and at 60 the latest answer stays. The Ink color question at 60 still drops the theme's name.
- `COSMETIC | options-map-80-dark-novar | The sample's header bar almost disappears into the window: #33383f on #2e3440 is 1.06 to 1. Also in options-ink-80-dark-novar, both at 60 and 120, and both in ascii. Fix: a row of the sample's own ground above the header bar.`
  Not fixed: these are the theme's own colors, drawn as given. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | options-organization-80-dark-named | The second swatch, "spruce", is nearly invisible: #0d2721 on #171012 is 1.19 to 1. Fix: a contrasting strip behind the swatches or a muted outline.`
  Not fixed: these are the theme's own colors, drawn as given. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | theme-60-dark-novar | Waymark's wrapped description runs straight into Survey's with no blank line. Fix: put the blank line between the choices and drop the one above the sample.`
  Not fixed: term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | theme-80-dark-named | The sample note sits directly against the panel's bottom edge, in every capture with a sample. Fix: a blank row above the note where rows allow.`
  Not fixed: the sample has no spare-row rule under it. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | theme-80-dark-named | https://cairn.pub/themes is drawn exactly like the help text around it; frames 3 and 9 underline it. Fix: underline the address, except in the one-ink looks.`
  Not fixed: term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | options-ink-80-dark-named | "Map detail doesn't appear in the sample." still shows on the Ink color question, where it doesn't apply. Fix: show it only on Map detail, and on Theme when Survey is marked.`
  Not fixed: term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | progress-stopped-80-dark-plain | The step that was cut short has the same mark as the steps that never started; only the line under it tells them apart. Fix: its own mark.`
  Not fixed: the line "This step may not have finished." under the step tells it apart without a new mark.
- `COSMETIC | review-80-dark-named | The title "Review the settings" sits directly on the first row with no blank line; frames 6 and 9b have one. Fix: move a blank line here.`
  Not fixed: term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | review-theme-60-dark-novar | At 60 columns the title "Review the settings" is gone and "Waymark" sits directly under the themes address. Fix: shorten the sample by one padding row and put the title back.`
  Not fixed: term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | review-theme-80-dark-novar | The sample's header bar (#33383f) nearly matches the dark window (#2e3440). Also review-theme-60, -120 dark-novar, options-map-80-dark-ascii, options-ink-80-dark-ascii. Fix: one row of the page color above the header.`
  Not fixed: these are the theme's own colors, drawn as given. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | review-theme-80-light-named | "The sample shows colors only." touches the bottom edge of the sample with no gap. Fix: a blank line under the sample where rows allow.`
  Not fixed: the sample has no spare-row rule under it. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | progress-waiting-80-light-novar | The waiting mark ◐ draws at about half the size of ● and ○, so the row that needs the reader is the faintest. Every progress-waiting capture. Fix: a glyph that fills the cell.`
  Not fixed: the mark's size comes from the font's ◐ glyph, and changing it means choosing another glyph. That is yours to call from the images.
- `COSMETIC | progress-failed-60-dark-novar | The stage line and the title "Setup didn't finish 0:01" have scrolled off the top. Research 9 approves printing every line of a failure, and the lab lines use some rows. Fix: shorten the text or drop a blank line.`
  Not fixed: research 9 approves printing every line of a failure, since nothing redraws it.
- `COSMETIC | too-small-50-dark-novar | Two plain lines, no bold lead and no key line; frame 9c has both. Research 7 approves this wording. Fix: bold first sentence and add "Ctrl+C stop".`
  Not fixed: research 7 approves this wording.
- `COSMETIC | options-map-80-dark-novar | The Survey sample's header bar nearly vanishes into the window (rgb(51,56,63) on rgb(46,52,64), 1.06 to 1). Also options-map-120-dark-novar, review-theme-60-dark-novar; options-ink-80-dark-named is similar. Fix: one row of page color above the header.`
  Not fixed: these are the theme's own colors, drawn as given. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | progress-waiting-80-dark-named | The waiting mark (◐) is the smallest mark on the screen, on the only step that needs the reader to act (7x7 px beside 9x10). Fix: a full-size glyph for Held, or a bold label.`
  Not fixed: the mark's size comes from the font's ◐ glyph, and changing it means choosing another glyph. That is yours to call from the images.
- `COSMETIC | review-80-dark-novar | "Create the site", the row that commits, is the plainest text on the screen, with no mark or weight. Fix: draw the row bold.`
  Not fixed: term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | theme-80-dark-novar | The note "The sample shows colors only…" touches the bottom edge of the sample panel. Every capture with a sample. Fix: a blank row where there is room.`
  Not fixed: the sample has no spare-row rule under it. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | review-theme-60-dark-novar | The sample note wraps to leave "site." alone, and the theme list starts directly under the help link. Fix: start the note at the outer margin and spend the saved row above the list.`
  Not fixed: term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | options-ink-60-dark-novar | The "Ink color" question never names its theme: the only answer above it is "Map detail", and "Theme   Survey" is gone. Frame 4b keeps it, and the 80 and 120 captures show it. Fix: drop the unanswered rows before the Theme answer. Cosmetic because the spec requires the name only for a kind with one theme.`
  Not fixed: the spec requires the theme's name on screen only for a kind with one theme. The grader called it cosmetic for that reason.
- `COSMETIC | options-map-60-dark-novar | The unanswered rows and the "Site name" and "Kind of site" answers are missing though two rows at the bottom are empty, and "AI crawlers" comes back on the next question. Departs from frame 4b. Fix: fill spare rows with the nearest earlier answers.`
  Not fixed: at 60 columns the site name, the kind, and the unanswered rows still give way, and two rows stay empty. term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | theme-60-dark-novar | Cramped: the first choice sits directly under the themes address, and the two wrapped descriptions run together. kind-60 has a blank line in both places. options-organization-60 likewise has no gap under "Colors". All 24 rows are used. Fix: at 60 columns drop a line, such as the second help line, for a blank above the list.`
  Not fixed: term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | options-map-80-dark-novar | The Survey sample's title bar (#33383f) almost matches the window (#2e3440), 1.06 to 1. Every options-map and options-ink capture with a sample on a dark ground and no CAIRN_THEME. Fix: a row of the sample's page color above the bar.`
  Not fixed: these are the theme's own colors, drawn as given. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | options-organization-80-dark-named | The second swatch (#0d2721, spruce) is nearly invisible on the sample's page (#171012). The color is the theme's own. Fix: outline the swatches, or place them on a contrasting strip.`
  Not fixed: these are the theme's own colors, drawn as given. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | theme-80-dark-novar | "The sample shows colors only…" sits directly against the sample's bottom edge in every capture with a sample. Fix: a blank row where the height allows.`
  Not fixed: the sample has no spare-row rule under it. Also, term-shots' one fix round went to the structural faults, and no later change touched this.
- `COSMETIC | review-60-dark-novar | "Review the settings" sits directly on its first row, and the account labels start two columns left of the site labels. Same at 80. Frame 9b has a blank line and one label column. Fix: indent the account labels.`
  Partly fixed: the account labels now share one column. The title still sits on the first row, because term-shots' one fix round went to the structural faults.

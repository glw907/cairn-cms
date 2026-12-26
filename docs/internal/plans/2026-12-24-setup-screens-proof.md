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

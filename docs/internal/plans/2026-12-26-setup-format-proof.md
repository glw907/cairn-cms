# Proof for round `setup-format`

## The captures

`node scripts/lab/term-shots.mjs <folder>` makes 89 captures of setup's screens in kitty, one for each mock.
Readers who hadn't built the screens compared every capture with its mock twice. One fix came between the two
grades, and one more reader looked at 22 captures of the second set for what a person would notice first.

The second grade read captures of commit `1a1c6e0d6`. In that set `waiting12` showed all twelve steps at 80
columns, where its mock leaves some out. No grader saw it, but the branch's reviewer did, and `c01ca9b6a` made the
sample's sentence longer. All 89 were captured again on that commit, and a new reader graded the five `waiting12`
captures. The text of the other 84 is the same as in the graded set, apart from spinner frames and seconds.

| Grade | Structural | Cosmetic |
| --- | --- | --- |
| First | 4 | 15 |
| Second, with the two extra readers' repeats | 8 | 21 |

## Structural findings

| Capture | Grade | What the reader saw | How it ended |
| --- | --- | --- | --- |
| `twelve-plain` | Both | The title row has no time since the start, and the mock has `0:48`. | Stays: the time, below. |
| `waiting12-plain` | Both | The title row has no time since the start, and the mock has `2:10`. | Stays: the time, below. |
| `waiting12-narrow-plain` | Both | The title row has no time since the start, and the mock has `2:10`. | Stays: the time, below. |
| `twelve-plain` | First | The running step has the mark `*`, and the mock has `o`. | Stays: the running mark, below. |
| `theme-narrow-plain` | Second | A blank row parts the two themes, and the mock has none. | Stays: the blank row, below. |

- **The time.** Decision record 0026 says that plain output has "no spinner and no ticking clock", and that part of
  it is still in force. The test 'plain mode draws no spinner frame and no moving clock' holds it. A time that
  stood still would be wrong a second later. The last drawing of a run says how long it took.
- **The running mark.** Section 1 of the research gives `o` to a step that hasn't started. Plain output has no
  bold, so with `o` only the detail line under the running step would tell it from the ones after it.
- **The blank row.** The mocks disagree by width. `plain/options.png` parts two choices of the same shape, a name
  over a one-line description, and at 60 columns neither `narrow-plain/theme.png` nor `narrow-plain/options.png`
  does. Section 6 asks for the row "between choices that wrap". The list puts it between choices that take more than
  one line, at either width, whenever the window has room.

## Cosmetic findings

Commit `1a1c6e0d6` puts a blank row between the theme sample and its note when the window has a row to spare. It
closed the first grade's finding in `theme-dark`, `theme-light`, `theme-unknown`, and `theme-mid`. These are open:

| Captures | What the reader saw | Why it's open |
| --- | --- | --- |
| `theme-narrow`, `options-dark`, `options-light`, `options-narrow` | The sample's note touches the sample's bottom edge. | All 24 rows are in use. A gap would push something else off the screen. |
| `building-dark`, `building-light`, `building-narrow`, `building-no-color`, `waiting12-dark`, `waiting12-light`, `waiting12-narrow` | `◐` draws smaller than `●` and `○`. | The font draws it that way, and the mocks show the same. |
| `options-dark`, `options-light`, `options-narrow`, `options-plain`, `options-narrow-plain` | Each choice is one long label, where the mock has a short name over a description. | The words come from the Survey theme's file, and no screen code can split them. |

"Map detail doesn't appear in the sample." shows on the Ink color question too, after Map detail is answered. No
capture stops there, so no reader graded it. It's still open.

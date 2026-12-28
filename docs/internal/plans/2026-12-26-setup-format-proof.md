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

## Open lines of the findings file

These are the 29 lines of `~/.local/state/cairn-setup-format/findings.txt`, all still open. Each group's reason is
given in full above.

**The time.** Plain output has no ticking clock, by record 0026.

```text
STRUCTURAL | twelve-plain | The title row's place reads "4 of 4 - Build" with no time since the start; the mock shows "4 of 4 - Build - 0:48"
STRUCTURAL | waiting12-plain | The title row's place reads "4 of 4 - Build" with no time since the start; the mock shows "4 of 4 - Build - 2:10"
STRUCTURAL | waiting12-narrow-plain | The title row's place reads "4 of 4 - Build" with no time since the start, though the 60-column row has room; the mock shows "4 of 4 - Build - 2:10"
STRUCTURAL | twelve-plain | The title row ends at "4 of 4 - Build" with no time since the start. The mock shows "4 of 4 - Build - 0:48".
STRUCTURAL | waiting12-narrow-plain | The title row ends at "4 of 4 - Build" with no time since the start. The mock shows "4 of 4 - Build - 2:10".
STRUCTURAL | waiting12-plain | The title row reads "4 of 4 - Build" with no time since the start; the mock reads "4 of 4 - Build - 2:10".
STRUCTURAL | waiting12-narrow-plain | The title row reads "4 of 4 - Build" with no time since the start; the mock reads "4 of 4 - Build - 2:10".
```

**The blank row.** The mocks disagree by width, and the list follows the number of lines in a choice.

```text
STRUCTURAL | theme-narrow-plain | A blank row parts the two choices (Waymark, Survey), though neither description wraps at 60 columns. The mock has no blank row there, and theme-narrow draws the same two choices with none.
```

**The `◐` mark.** The font draws it small, and the mocks show the same.

```text
COSMETIC | building-dark | The ◐ mark draws small beside ● and ○ (known item; the mock shows the same)
COSMETIC | building-light | The ◐ mark draws small beside ● and ○ (known item; the mock shows the same)
COSMETIC | building-narrow | The ◐ mark draws small beside ● and ○ (known item; the mock shows the same)
COSMETIC | building-no-color | The ◐ mark draws small beside ● and ○ (known item; the mock shows the same)
COSMETIC | waiting12-dark | The ◐ mark draws small beside ● and ○ (known item; the mock shows the same)
COSMETIC | waiting12-light | The ◐ mark draws small beside ● and ○ (known item; the mock shows the same)
COSMETIC | waiting12-narrow | The ◐ mark draws small beside ● and ○ (known item; the mock shows the same)
COSMETIC | building-light | Known item: `◐` draws much smaller than the `●` and `○` around it, on the one step that needs the person.
COSMETIC | waiting12-dark | Known item: `◐` draws much smaller than the `●` and `○` around it.
COSMETIC | waiting12-dark | The amber ◐ beside "Deploy the site" draws much smaller than the ● and ○ marks (known item; the mock shows the same).
COSMETIC | waiting12-light | The amber ◐ beside "Deploy the site" draws much smaller than the ● and ○ marks (known item; the mock shows the same).
COSMETIC | waiting12-narrow | The amber ◐ beside "Deploy the site" draws much smaller than the ● and ○ marks (known item; the mock shows the same).
```

**The long labels.** The words come from the Survey theme's file.

```text
COSMETIC | options-dark | Each choice is one run-on label ("Survey sheet: map details throughout"), so the marked one is two wrapped lines of bold violet. The Theme and Kind of site lists, and this mock, show a short name with a separate description.
COSMETIC | options-narrow | Same run-on choice labels, with no separate description as on the theme list.
```

**The sample's note.** All 24 rows are in use.

```text
COSMETIC | theme-narrow | The sample's note touches the sample's bottom edge, with no blank row between (known item; all 24 rows are in use).
COSMETIC | options-dark | The sample's note touches the sample's bottom edge, with no blank row between (known item; all 24 rows are in use).
COSMETIC | options-light | The sample's note touches the sample's bottom edge, with no blank row between (known item; all 24 rows are in use).
COSMETIC | options-narrow | The sample's note touches the sample's bottom edge, with no blank row between (known item; all 24 rows are in use).
COSMETIC | options-dark | Known item: the sample's note touches the sample's bottom edge. It shows more now, because theme-dark has a gap there.
COSMETIC | options-narrow | Known item: the sample's note touches the sample's bottom edge.
COSMETIC | theme-narrow | Known item: the sample's note touches the sample's bottom edge.
```

## What no reader reported

In `failed-narrow` and `failed-narrow-plain` the title row and stage line have scrolled off the top of a 60-column
window. The ending shows two rows its mock leaves out, the site's name and "What setup did". Section 6 of the research
lets an ending run longer than the window, since it's printed once and scrolls.

## The page you approve

All 89 were captured again on `main` at `97b84b861`. The page `~/.local/state/cairn-setup-format/look/index.html`, on
pavilion, shows each capture beside its mock, grouped by look with `dark` first, and lists the open lines. It loads
nothing from the network.

**Merging this pull request approves the look.** If you send it back and say what's wrong, a fresh task session starts
on this branch with your words in its goal and fixes it. The round's closeout and `setup-live` wait until then.

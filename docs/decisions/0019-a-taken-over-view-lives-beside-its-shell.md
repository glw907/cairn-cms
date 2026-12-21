# A taken-over view lives beside its shell

## Status

Accepted

## Context

A made site draws each public page through a shell: a short route file that imports a view from the
installed theme and passes it what the route holds. `cairn take-over <page>` gives the site a copy of a view
or a part to edit. The route asked for the route file itself to become the copy.

That works for the home and archive pages only, whose shells pass `{data}` alone. The layout and error
shells also hand their view the theme's and the site's style sheets, the entry shell hands it the title
pattern, and the preview shell draws the preview banner. A copy in the route file loses each of those. A
probe that took the layout over this way built and type-checked clean, and shipped a site with no theme
styles. Record 0010 put the sheets in the shells because a packaged view can't import the site's
`#theme/*.css?url`.

## Decision

The options were:

1. The copy replaces the route file.
2. The copy goes to `src/theme/<Name>.svelte`, and the route file stays a shell that imports it.

We pick option 2. The copy of a view or a part sits under `src/theme/`, named by its file's stem, such as
`Home` or `EntryRow`. `shellFor(route, record, { takenOver })` writes each shell that draws a taken-over
view with `#theme/<Name>.svelte` in place of the package's module. For a taken-over part, each shell whose
view takes it imports the copy and passes it as `parts={{ <Name> }}`. `siteFiles` takes the same
`takenOver` and passes it to each shell. With no names taken over, every shell's text is what it was before
the option existed.

A table inside `src/lib/scaffold/shell.ts` names each view, the routes that draw it, and the parts its
`parts` prop takes. A test holds that table against each theme view's `parts` prop.

The theme sheet's shell leaves `.cairn-stock` out of Tailwind's scan, since the commands keep the stock
text of each copy there and its classes must not reach the site's sheet.

Option 1 needs either a source transform that splices each shell's wiring into the copied view, or a move
of the sheets and the title pattern into the views, against record 0010. It also makes a view that two
routes draw, `ArticleView`, into two copies.

## Consequences

One copy serves every route that draws its view. The entry and preview pages share one `ArticleView`.
The route file stays a shell that `cairn update` can rewrite, and the index hashes the text `shellFor`
wrote with the site's names. `ShellOptions` joins `./scaffold` at the Unstable tier, and ruling
`scaffold-published-entry` records it. A theme outside the package has no row in the table. None of its
views can be taken over until a theme declares them.

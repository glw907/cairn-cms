# Manage your tags

Your tag list is the shared set of tags the whole site picks from. This page shows how to add a tag to the list, rename one, remove one that nothing uses, and bring in tags that entries already carry.

You need to be signed in with a role that can use the **Tags** screen. Owners always can, and your site can limit the screen to certain roles. If **Tags** isn't in your sidebar, ask your site owner. This page doesn't cover putting a tag on an entry. You do that in the entry's **Details** panel, which [Write in the editor](write-in-the-editor.md) describes. If the editor refuses a tag, see [When something goes wrong](when-something-goes-wrong.md).

## Open the Tags screen

Select **Tags** in the sidebar. The numbered list after the following figure names the parts of the screen.

```repro
story: tags/screen
alt: Reproduction of the Tags screen, with an Add a tag field, a list of tags with their stored forms and counts, and a Save changes button.
caption: How-To and Community News are in use, so their trash buttons are gray. Gear shows Unused and an active trash button. Below the list, Already on your entries offers member-spotlight, a tag that entries carry and the list lacks.
```

1. The **Add a tag** field is where you type a new tag's name.
1. The **Your tags** list shows each tag's name, how it's stored, and how many entries use it.
1. The trash button appears active only beside a tag that no entry uses.
1. The section called **Already on your entries** lists tags that entries carry but your list doesn't have yet.
1. **Save changes** applies everything you did on the screen. Nothing you change takes effect until you select it, and the screen then shows **Tags saved.**

## Add a tag

1. In the **Add a tag** field, type the tag's name, such as Release notes.
1. Read the line under the field. It says how the tag will be stored, such as **release-notes**. Editors see the name you typed, and entries keep the stored form.
1. Select **Add tag**, or press Enter.
1. Select **Save changes**.

The stored form is the name in lowercase, with hyphens between the words. Two messages can appear under the field instead:

- **That name has no letters or numbers to make a tag from.** Type a name with at least one letter or number.
- **A tag is already stored as** followed by the stored form in quotation marks. Your list already has a tag that stores the same way. Use that tag, or type a different name.

## Rename a tag

Rename a tag when you want to fix a spelling or change how it reads.

1. In the **Your tags** list, select the name you want to change.
1. Type the new name.
1. Select **Save changes**.

A rename is safe because the stored form never changes. Entries already tagged keep the tag, and they show the new name.

## Remove a tag nothing uses

1. In the **Your tags** list, find a tag marked **Unused**.
1. Select the trash button beside it.
1. Select **Save changes**.

A tag that entries use shows how many, such as 3 entries. Its trash button is faded and doesn't work. When you point to it, a tooltip explains that you need to take the tag off those entries first. The count includes entries with edits that someone saved but hasn't published.

If someone starts using a tag while you remove it, **Save changes** refuses and says the tag is still in use. Take the tag off those entries, and then try again.

## Add tags that entries already have

Entries sometimes carry tags that aren't on your list. The **Already on your entries** section appears when that happens. It shows each tag with the number of entries that use it.

1. Find the tag in the **Already on your entries** section.
1. Select **Add to list** beside it.
1. Repeat for each tag you want to keep.
1. Select **Save changes**.

Each tag you add moves into **Your tags**, with a name made from its stored form. Rename it if you want a different name.

## Recover when Save changes is refused

Besides a tag that's still in use, **Save changes** can refuse in these cases. The message says what to do.

- Someone else saved the tag list after you opened this screen.
- The screen couldn't read the tag list when it opened.
- Another change was saved at the same moment as yours.

If someone changed the tag list after you opened this screen, you see this message:

<!-- vale Microsoft.Contractions = NO -->
<!-- The bolded messages are quoted exactly as the product shows them, so a contraction rule cannot rewrite them. -->
**Someone else saved a change here after you opened this page. Reload to see it. Reloading clears your edits.**
<!-- vale Microsoft.Contractions = YES -->

A change someone made to a menu or to the tidy settings doesn't cause this message. Saving again gives the same message. To save your edits:

1. Reload the page. The tag list shows their change, and your edits are cleared.
1. Make your changes again.
1. Select **Save changes**.

If the screen couldn't read the saved tag list when it opened, it shows an empty list, and **Save changes** refuses with this message:

<!-- vale Microsoft.Contractions = NO -->
**This page couldn't read your saved settings when it opened, so your change wasn't saved. Reload to try again. Reloading clears your edits.**
<!-- vale Microsoft.Contractions = YES -->

To save your edits:

1. Reload the page.
1. If your tags appear, make your changes again, and then select **Save changes**.

If the list is still empty after you reload and you expected tags, tell your site owner.

If another change was saved at the same moment as yours, you see this message:

<!-- vale Microsoft.Contractions = NO -->
**Another change was saved at the same moment. Save again.**
<!-- vale Microsoft.Contractions = YES -->

Your edits stay on the screen. Select **Save changes** again. If you then see the first message, follow its steps.

## Where to go next

To put a tag on an entry, see [Write in the editor](write-in-the-editor.md). If the editor refuses a tag, see [When something goes wrong](when-something-goes-wrong.md).

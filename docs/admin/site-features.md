# Turn site features on or off

A site feature is an optional part of the public site, such as search or tag pages. The `features` list in `cairn-site.json` names the ones your site uses. This page shows how to change that list and bring the site's files in line with it. It also says what happens to files you edited.

The page is for the person who runs the site. You need a terminal in the site's folder, and you edit one file in a text editor. For the other fields of `cairn-site.json`, read the [Site record reference](./site-record.md).

## Know the feature ids

The `features` list takes the following ids, and any other id stops the build.

| Id | Feature |
| --- | --- |
| `search` | Search across the site |
| `contact` | A contact form |
| `tags` | Tag pages |

cairn accepts all three ids, but it doesn't include pages for any of them yet. Until it does, a listed id adds no files to your site. The steps on this page apply to a feature from the first version that includes its pages.

## Change the list

`cairn update` starts only when every change is committed, so commit the edit before you run it.

1. In `cairn-site.json`, add the feature's id to `features`, or remove it. The following line turns on two features:

   ```json
   "features": ["search", "tags"],
   ```

2. Commit the change, but don't push it yet. A push to the default branch starts a deploy, and a feature that has no page yet fails the build.
3. Find the version of cairn that your site has:

   ```
   npm ls @glw907/cairn-cms
   ```

4. Run the update with that version, so that the site's features change and its version doesn't. For a site on version 1.0.0, run the following command:

   ```
   npx cairn update 1.0.0
   ```

5. Read the report. It lists each file that the command added or deleted, and each file it kept because of something you changed.
6. Commit the changes, then push.

If you skip the update, the build fails for a feature that has no page at its address. The error names the feature, the address, and `npx cairn update`.

## Keep your own page at a feature's address

If your site already has a route at an address that a feature uses, such as `/tags`, `cairn update` writes none of the feature's files for that address. The report names your file. The build accepts your route as the feature's page.

To use cairn's page instead, delete or move your route, commit, and run the update again.

## Turn off a feature you changed

When you take a feature out of the list, `cairn update` deletes the route files it wrote for that feature. The report lists them under "Deleted, because the site no longer uses them." Two kinds of files stay:

- **A route file you edited.** The report names it, along with any file beside it in the same route. The page stays on your site until you delete those files.
- **A view you took over.** `cairn take-over` copied it into `src/theme/`, and the copy stays there. No page uses it while the feature is off, unless you edited the route file that draws it. Turn the feature on and run the update again, and the site uses your copy.

To delete a copy you no longer want, run `npx cairn give-back` with the view's name. If you edited the copy, add `--force`.

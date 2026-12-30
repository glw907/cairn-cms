// cairn-cms: the `cairn` root help, printed by `cairn --help`, `cairn help`, and a usage error at
// the root. It lists only commands the frame's table holds, so a new command adds its line
// here with its module.

/** The root help text, ending with one newline. */
export const ROOT_HELP = `Usage: cairn <command> [options]

Set up, check, and maintain a cairn site.

Commands:
  new                 Set up a new site and publish it.
  doctor [<dir>]      Check that a site's folder is set up correctly.
  audit               Check the site's code against cairn's design rules.
  guidance <action>   Install or check the Claude Code guidance cairn ships.
  manifest            Write the site's content manifest.
  pages               List pages, parts, and cairn's files, and their state.
  take-over <page>    Copy a page or part into the site to edit it.
  changes <page>      Show what the installed cairn changed in a page or part.
  give-back <page>    Use the stock page or part again, deleting the copy.
  update [<version>]  Install a version of cairn and update its files.
  help [<topic>]      Print help for a command, or for agents.

Options:
  -h, --help          Print this help.

An unknown command exits 2.
Run cairn <command> --help for a command's options.
Run cairn help agents for the guide an agent follows to set up a site.
`;

# create-cairn-site

Sets up a [cairn](https://github.com/glw907/cairn-cms) site in the current folder. The package installs the
`@glw907/cairn-cms` engine and runs its `cairn new` command. It needs Node.js 24 or later.

## Set up a site

1. Create an empty folder and change to it:

   ```sh
   mkdir my-site && cd my-site
   ```

2. Run setup:

   ```sh
   npm create cairn-site
   ```

To pass options to `cairn new`, put them after `--`. For example, this command lists every option:

```sh
npm create cairn-site -- --help
```

## What it installs

The engine is installed at the same version as this package. If the folder already has the engine in `node_modules`,
that copy runs, whatever its version. The package adds a `package.json` when the folder has none, and npm runs without
any package's install scripts.

The output of `npm install` goes to standard error, so standard output holds what `cairn new` prints. `npm create` also
prints a short banner there. To leave it out, for example when a script reads the output, add `--silent`:

```sh
npm create --silent cairn-site -- --help
```

The exit code is the one `cairn new` returns, or 130 if a signal stopped it.

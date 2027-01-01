// cairn-cms: the packages one release publishes, engine first, all at one version. The release
// scripts read their package list here. `check-stable-source.mjs` keeps a list of its own.

/**
 * Each published package's manifest, by package name.
 * @type {Record<string, string>}
 */
export const MANIFESTS = {
  '@glw907/cairn-cms': 'package.json',
  '@glw907/cairn-cms-dev': 'packages/cairn-cms-dev/package.json',
  'create-cairn-site': 'packages/create-cairn-site/package.json'
};

/** The published package names, engine first. */
export const PACKAGES = Object.keys(MANIFESTS);

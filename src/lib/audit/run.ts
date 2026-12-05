// cairn-audit's static runner: assemble the substrates once, hand every registered rule the same
// context, and return one report. The runner reads the filesystem; the rules do not, which is what
// keeps the rule core pure and testable against fixtures.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadImportChain } from './import-chain.js';
import { parseComponent } from './markup.js';
import { parseSheet } from './sheet.js';
import { applySuppressions } from './suppress.js';
import { staticRules } from './rules/static/index.js';
import { CONFIG_FILE, isPublicFile, isUnderRoots } from './config.js';
import type { Dirent } from 'node:fs';
import type { AuditConfig } from './config.js';
import type { ParsedComponent } from './markup.js';
import type { AuditReport, CssSource, Finding, Measured, SourceFile, StaticRule, StaticRuleContext } from './types.js';
import { CairnError } from '../diagnostics/error.js';

/**
 * Every file under a directory carrying one of the given extensions, recursively, as paths
 * relative to the audited root.
 */
function filePaths(root: string, dir: string, extensions: readonly string[]): string[] {
  let entries: Dirent[];
  try {
    entries = readdirSync(resolve(root, dir), { withFileTypes: true });
  } catch {
    // A scan-scope path a given tree does not have. The default scope spans the library and a
    // consumer site, so an absent directory is the normal case rather than a misconfiguration.
    return [];
  }
  return entries.flatMap((entry) => {
    const relPath = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return filePaths(root, relPath, extensions);
    return extensions.some((extension) => entry.name.endsWith(extension)) ? [relPath] : [];
  });
}

/**
 * Every matching file under one scope's directories, read once and deduplicated by path. Each
 * scope carries the identical existence rule: a configured path the tree does not have throws,
 * since honoring a misspelled one as an empty scan is the silent green the spec rejected the
 * ESLint route over, while a default path a given tree does not have is skipped, since the
 * default spans the library and a consumer site. `missingScope` builds that error's message,
 * which names the config key the caller's scope came from. `keep` narrows the walk to the paths a
 * scope actually claims, before any file is read.
 */
function readScope(
  config: AuditConfig,
  dirs: string[],
  fromConfig: boolean,
  extensions: readonly string[],
  missingScope: (dir: string) => string,
  keep: (path: string) => boolean = () => true
): SourceFile[] {
  const seen = new Set<string>();
  const files: SourceFile[] = [];
  for (const dir of dirs) {
    if (fromConfig && !existsSync(resolve(config.root, dir))) throw new CairnError('audit.cannot-run', { message: missingScope(dir) });
    for (const path of filePaths(config.root, dir, extensions)) {
      if (seen.has(path) || !keep(path)) continue;
      seen.add(path);
      files.push({ file: path, source: readFileSync(resolve(config.root, path), 'utf8') });
    }
  }
  return files;
}

/** Every component under one scope's directories, parsed once. Shared by `static.scope` and `static.adminScope`. */
function parseScope(config: AuditConfig, dirs: string[], fromConfig: boolean, key: string): ParsedComponent[] {
  return readScope(
    config,
    dirs,
    fromConfig,
    ['.svelte'],
    (dir) => `${dir}: the configured static scan scope does not exist (${CONFIG_FILE}, ${key})`
  ).map((file) => parseComponent(file.file, file.source));
}

/** The standalone CSS files `config.staticCssFiles` names, read once for the whole run. */
function loadCssFiles(config: AuditConfig): CssSource[] {
  return config.staticCssFiles.map((path) => ({
    file: path,
    source: readFileSync(resolve(config.root, path), 'utf8'),
  }));
}

/**
 * Every `.ts`/`.svelte` file under `config.sourceScope`, read once for the whole run: the
 * substrate the source-text-family static rules scan.
 */
function loadSources(config: AuditConfig): SourceFile[] {
  return readScope(
    config,
    config.sourceScope,
    config.sourceScopeFromConfig,
    ['.ts', '.svelte'],
    (dir) => `${dir}: the configured source scan scope does not exist (${CONFIG_FILE}, static.sourceScope)`
  );
}

/** What the public scope holds: its components, parsed, and its standalone CSS files. */
interface PublicScope {
  files: ParsedComponent[];
  cssFiles: CssSource[];
}

/**
 * Every `.svelte` and `.css` file the public scope claims (`isPublicFile`, config.ts), read once.
 * A run whose public roots together match no file fails naming `public.scope`, since a public rule
 * that scanned nothing would read as a clean tree.
 */
function loadPublicScope(config: AuditConfig): PublicScope {
  const claimed = readScope(
    config,
    config.publicScope,
    config.publicScopeFromConfig,
    ['.svelte', '.css'],
    (dir) => `${dir}: the configured public scan scope does not exist (${CONFIG_FILE}, public.scope)`,
    (path) => isPublicFile(config, path)
  );
  if (claimed.length === 0) {
    throw new CairnError('audit.cannot-run', {
      message: `the public scan matched no files under ${config.publicScope.join(', ')}. Name the public scope in ${CONFIG_FILE} (public.scope).`,
    });
  }
  return {
    // A public file's preprocessed style block is named by the public rules, never fatal: the
    // public scope is advisory, and it must not stop the error-tier admin audit beside it.
    files: claimed
      .filter((file) => file.file.endsWith('.svelte'))
      .map((file) => parseComponent(file.file, file.source, { tolerateStyleLang: true })),
    cssFiles: claimed.filter((file) => file.file.endsWith('.css')),
  };
}

/**
 * The site's import chain from `public.stylesheets`. A configured entry the tree does not have
 * throws, the same rule a configured scope root follows; the default entry a tree lacks is
 * recorded as unread, since a site with no public theme is the normal case.
 */
function loadChain(config: AuditConfig) {
  if (config.publicStylesheetsFromConfig) {
    for (const entry of config.publicStylesheets) {
      if (!existsSync(resolve(config.root, entry))) {
        throw new CairnError('audit.cannot-run', { message: `${entry}: the configured public stylesheet does not exist (${CONFIG_FILE}, public.stylesheets)` });
      }
    }
  }
  return loadImportChain(config.root, config.publicStylesheets);
}

function byPosition(a: Finding, b: Finding): number {
  return a.file === b.file ? a.line - b.line : a.file.localeCompare(b.file);
}

/**
 * Every compiled-class source `config.sheetPaths` names, concatenated into one CSS text. Each
 * source is read independently so a missing one names itself in the error rather than the whole
 * list failing anonymously; a config that believes a class is covered by a site source it
 * misspelled would otherwise silently fall back to the packaged sheet alone.
 */
function loadSheetSources(config: AuditConfig): string {
  return config.sheetPaths
    .map((path) => {
      const sheetPath = resolve(config.root, path);
      try {
        return readFileSync(sheetPath, 'utf8');
      } catch {
        throw new CairnError('audit.cannot-run', {
          message: `${sheetPath}: the built admin stylesheet is missing. Build the package, or name the sheet in ${CONFIG_FILE}.`,
        });
      }
    })
    .join('\n');
}

/**
 * Narrow a rule registry to the ids `--rule` named, in registry order regardless of the order
 * `ids` lists them. Undefined or empty `ids` returns `rules` unchanged, the whole registry a
 * caller ran before `--rule` existed. An id that matches no registered rule throws, naming every
 * known id, since silently running a smaller registry than the one asked for is the ambiguity
 * `--rule` exists to remove.
 */
export function selectRules(rules: StaticRule[], ids: string[] | undefined): StaticRule[] {
  if (ids === undefined || ids.length === 0) return rules;
  const known = rules.map((rule) => rule.id);
  const unknown = ids.filter((id) => !known.includes(id));
  if (unknown.length > 0) {
    throw new CairnError('audit.cannot-run', {
      message: `unknown --rule id${unknown.length > 1 ? 's' : ''} ${unknown.join(', ')}. Known rule ids: ${known.join(', ')}`,
    });
  }
  const wanted = new Set(ids);
  return rules.filter((rule) => wanted.has(rule.id));
}

/**
 * Run the static audit. `rules` defaults to the shipped registry and is injectable so a test can
 * drive the pipeline with a rule.
 */
export function runStatic(config: AuditConfig, rules: StaticRule[] = staticRules()): AuditReport {
  // A public-scope rule reads the site's stylesheet chain, never the compiled admin sheet, so
  // a selection made only of them runs with none built and none named, and the static scope those
  // rules never read is not required to hold a file.
  const readsStaticScope = rules.some((rule) => !rule.publicScope);
  const sheet = parseSheet(readsStaticScope ? loadSheetSources(config) : '');
  const files = parseScope(config, config.staticScope, config.staticScopeFromConfig, 'static.scope');
  const adminFiles = parseScope(config, config.adminScope, config.adminScopeFromConfig, 'static.adminScope');
  const cssFiles = loadCssFiles(config);
  const adminCssFiles = cssFiles.filter((cssFile) => isUnderRoots(cssFile.file, config.adminScope));
  const sources = loadSources(config);
  if (readsStaticScope && files.length === 0 && cssFiles.length === 0) {
    throw new CairnError('audit.cannot-run', {
      message: `the static scan matched no files under ${config.staticScope.join(', ')}. Name the scan scope in ${CONFIG_FILE} (static.scope).`,
    });
  }
  // The public scope is read only when a selected rule resolves over it, so an admin-only run
  // over an admin-only tree never fails on a scope none of its rules reads.
  const publicScope = rules.some((rule) => rule.publicScope) ? loadPublicScope(config) : null;
  // The import chain is read for the same reason: only a rule that reads it pays for the walk.
  const chain = rules.some((rule) => rule.importChain) ? loadChain(config) : undefined;
  const contextFor = (rule: StaticRule): StaticRuleContext => {
    if (rule.publicScope && publicScope) {
      return { files: publicScope.files, sheet, config, cssFiles: publicScope.cssFiles, sources, chain: rule.importChain ? chain : undefined };
    }
    return rule.adminOnly
      ? { files: adminFiles, sheet, config, cssFiles: adminCssFiles, sources }
      : { files, sheet, config, cssFiles, sources };
  };
  const raised = rules.flatMap((rule) => rule.check(contextFor(rule)));
  const measured = rules.flatMap((rule) => rule.measured?.(contextFor(rule)) ?? []);
  // A file `adminScope` and `staticScope` both cover (the two roots overlap by default) is
  // deduplicated by path so its suppression directives resolve once, never once per scope. The
  // source-text walk is inserted first and the markup/CSS walks overwrite it by path, so a
  // component both it and the markup parse cover keeps its parsed `nodes` and its ordinary
  // directive judgment; a source-text entry never carries `nodes`, and is marked
  // `suppressionsOnly` so a directive found only by the plain-text walk can still silence a
  // matching finding without itself being judged reasonless or dead (raw source text cannot
  // tell a real directive from a mention of one in a string, a fixture, or a doc comment).
  const suppressionSources = new Map<string, ParsedComponent | CssSource | (SourceFile & { suppressionsOnly: true })>();
  for (const file of sources) suppressionSources.set(file.file, { ...file, suppressionsOnly: true });
  for (const file of [...files, ...adminFiles, ...cssFiles, ...(publicScope?.files ?? []), ...(publicScope?.cssFiles ?? [])]) {
    suppressionSources.set(file.file, file);
  }
  // A `--rule`-scoped run passes a narrowed `rules`, so a directive naming a rule outside that
  // selection is judged against the ids this run actually executed, not the full registry, which
  // is what keeps a scoped run from reporting every ordinary out-of-scope directive as dead.
  const ranRuleIds = new Set(rules.map((rule) => rule.id));
  const split = applySuppressions(raised, [...suppressionSources.values()], ranRuleIds);
  return {
    findings: [...split.findings].sort(byPosition),
    suppressed: [...split.suppressed].sort(byPosition),
    filesScanned:
      files.length + sources.length + (publicScope ? publicScope.files.length + publicScope.cssFiles.length : 0),
    ruleIds: rules.map((rule) => rule.id),
    measured,
    ...(chain && chain.unread.length > 0 ? { unreadImports: chain.unread } : {}),
  };
}

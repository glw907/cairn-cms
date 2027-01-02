// cairn-cms: the route files and theme views that belong to a feature. A site gets them only while
// its record's `features` names the feature. `shell.ts` joins these tables to the shells and views
// every site has, so nothing else reads them.

/** How one page shell draws its view: the import it names, and the parts it passes. */
export interface Drawn {
  /** The module the view is imported from. */
  readonly view: string;
  /** The import lines for the site's part copies, each ending in a newline, or empty. */
  readonly partImports: string;
  /** The view element's `parts` attribute with a leading space, or empty. */
  readonly partsProp: string;
}

/** A page shell: the view it draws, by the view's name, and its text's writer. */
export interface PageShell {
  readonly view: string;
  readonly build: (drawn: Drawn) => string;
}

/** One route file of a feature: its whole text, or the page shell that writes it. */
type FeatureShell = { readonly feature: string } & ({ readonly text: string } | PageShell);

/** Each route file a feature adds, keyed by its path from the site's root. */
export const FEATURE_SHELLS: ReadonlyMap<string, FeatureShell> = new Map();

/** Each view a feature adds to every theme, keyed by its file's stem, with the parts its `parts` prop takes. */
export const FEATURE_VIEWS: ReadonlyMap<string, { readonly feature: string; readonly parts: readonly string[] }> = new Map();

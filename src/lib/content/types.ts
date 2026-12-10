// cairn-cms: the content model a site's adapter declares, and the engine-internal descriptors
// it normalizes into. The adapter and runtime contract that names these lives in `site/types.ts`.
// Field descriptors are plain data so a `load` function can hand them across the server-to-client
// boundary to the editor form.
import type { DatePrefix } from './ids.js';
import type { Fieldset } from './fieldset.js';
import type { FieldDescriptor } from './fields.js';

/**
 * The stored value of an `image` field: a `media:` reference, a screen-reader description, and an
 *  optional caption.
 * @public
 */
export interface ImageValue {
  src: string;
  alt: string;
  caption?: string;
  /** An explicit decorative choice: an empty alt that is not debt. Omitted unless true. */
  decorative?: boolean;
}

/**
 * One validation failure located by a path: a top-level key, then a row index and/or a leaf sub-key.
 * @public
 */
export interface ValidationIssue {
  /** The path to the failing field, e.g. ['faq', 0, 'question'] or ['address', 'city'] or ['title']. */
  path: (string | number)[];
  /** The author-facing message, naming the field's label. */
  message: string;
}

/**
 * A validator's verdict. On success it carries the normalized frontmatter to commit; on failure it
 * carries field-keyed error messages (the empty key is a form-level error) and, additively, the
 * located `issues` with multi-segment paths so the form can route a nested-container error to the
 * right input. Invalid input bounces to the form and never reaches git.
 * @public
 */
export type ValidationResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; errors: Record<string, string>; issues?: ValidationIssue[] };

/**
 * A field descriptor with its frontmatter key re-attached as `name`. This is the normalized form
 *  `ConceptDescriptor.fields` carries: `normalizeConcepts` derives it from a concept's `fieldset`
 *  record so every consumer (the editor form, the form decoder, the media extractor) iterates an
 *  array and reads `name` rather than the keyed record.
 * @public
 */
export type NamedField = FieldDescriptor & { name: string };

/**
 * Per-site configuration for one content concept. One `fields` record of field descriptors is the
 * single source of truth for the editor form, the validator, and the inferred frontmatter type.
 * Generic over that record so a concept's concrete type survives for typed reads. A concept also declares its routing and URL policy here (`routing`, `permalink`,
 * `datePrefix`), resolved by `normalizeConcepts`.
 * @public
 */
export interface ConceptConfig<R extends Record<string, FieldDescriptor> = Record<string, FieldDescriptor>> {
  /**
   * Repo-relative content directory, e.g. "src/content/posts": no leading or trailing slash. The
   *  engine uses it verbatim, and `createSiteResolver` and the build's manifest step refuse a `dir`
   *  outside `src/content`. Entries sit directly in it, never in subfolders.
   *  An entry's id is its filename without `.md`, at `${dir}/${id}.md`; an id is lowercase ASCII
   *  letters, digits, and single hyphens. A dated concept's filename also carries a leading date
   *  prefix of the `datePrefix` granularity, which only the URL slug drops: the entry's date comes
   *  from its `date` field.
   */
  dir: string;
  /** Sidebar label; defaults from the concept id when omitted. */
  label?: string;
  /** The singular noun for the create affordances ("New post"); defaults to `label` when omitted. */
  singular?: string;
  /**
   * The concept's field descriptors, keyed by frontmatter key: the source of the form projection, the
   *  generated validator, and the inferred type. An admin save writes the entry's frontmatter from
   *  the validator's output alone, so a key the record does not declare is dropped from the file at its first admin save. The engine reads
   *  `title` (an entry without one falls back to its id), `date`, `updated`, `description`,
   *  `draft`, and the head fields `image`, `robots`, and `author` by literal name, so a site that
   *  wants one to survive declares it as a field. The validator also runs when the site builds its
   *  content indexes: a non-draft entry whose frontmatter fails it fails the build.
   */
  fields: R;
  /**
   * A cross-field or body-dependent check over the entry's normalized front matter and its body. It
   *  runs only after every per-field check passes, and returns an error message for each field it
   *  refuses, keyed by field name, or nothing to pass. The save refuses with the message on the
   *  named field. It never transforms the data, and is server-only, since it may carry closures. A
   *  throw is not caught: the save fails with a server error and commits nothing, the site's
   *  build fails, and a preview of the entry fails with a server error. Synchronous by design: it
   *  runs inline in the save action's request path on every save, so a check needing external data
   *  pre-fetches it and reads it inside the callback instead of awaiting.
   */
  validate?: (data: Record<string, unknown>, body: string) => Record<string, string> | undefined;
  /**
   * This concept's routing: the `'dated'` (a routable page with a date), `'page'` (a routable static page),
   *  `'embedded'` (not routable), or `'custom'` (a routable page a route in the site serves) shorthand.
   *  Omitted means `'page'`. Every routable concept's entries get an address and a sitemap entry; a
   *  `'dated'` concept's permalink may also use the date tokens, and its index sorts newest first (an
   *  undated concept's sorts by title). An `'embedded'` concept has no public page and no sitemap entry,
   *  but keeps a directory, fields, and an admin list and editor, which label its identifier **Name**
   *  and offer **Rename** rather than **Change address**. A `'custom'` concept's entries resolve at their
   *  permalink, reach the sitemap, the link picker, and `cairn:` links, and keep the **Address**
   *  labels, but the catch-all route neither lists nor serves them and they have no markdown twin: the
   *  site writes the route at the permalink. Which entries reach an RSS or JSON feed is the site's feed
   *  route's choice.
   */
  routing?: 'dated' | 'page' | 'embedded' | 'custom';
  /** The permalink pattern, root-relative, e.g. `/blog/:year/:slug`. Defaults by concept id. */
  permalink?: string;
  /** Date-prefix granularity for a dated concept's id-to-slug stripping. Defaults to `day`. */
  datePrefix?: DatePrefix;
  /**
   * Frontmatter keys to surface on each `ContentSummary.summaryFields`, so a list card reads an authored
   *  field without a per-entry detail read. Defaults to none. `defineConcept` keys this list to the
   *  declared fields, and compose throws when a key from an untyped caller is not one.
   */
  summaryFields?: string[];
}

/**
 * A concept's URL policy, declared on the adapter concept itself (`ConceptConfig.permalink` and
 * `ConceptConfig.datePrefix`) since Contract v2. `permalink` is a `/`-prefixed pattern of literal
 * segments and the tokens `:slug`, `:year`, `:month`, `:day`. `datePrefix` is the filename
 * date-prefix granularity for a dated concept. Both default in `normalizeConcepts` when omitted.
 */
export interface ConceptUrlPolicy {
  permalink?: string;
  datePrefix?: DatePrefix;
}

/**
 * A site's stated stance toward AI training crawlers, read by `buildRobots`/`buildRobotsResponse`
 * (`/delivery`). `'decline'` emits `Disallow: /` for every token in the engine's crawler table
 * plus `Content-Signal: ai-train=no`; `'invite'` emits an affirmative `Content-Signal` and no
 * `Disallow`. Unset (the default on every site today) emits neither: the engine states no
 * posture it was not told to state.
 *
 * Declining is a request that named crawlers say they honor, not enforcement; robots.txt has no
 * mechanism to block a fetch. OpenAI documents that robots.txt rules "may not apply" to its
 * `ChatGPT-User`, and Perplexity that `Perplexity-User` "generally ignores" them, since a user
 * initiated the fetch, so a fully declining site can still be fetched live when someone asks an
 * assistant about it.
 * @public
 */
export type AiPosture = 'invite' | 'decline';

/**
 * Magic-link sender identity for Cloudflare Email Sending.
 * @public
 */
export interface SenderConfig {
  /** The address the magic-link email is sent from. */
  from: string;
  /** The single address a reply to the magic-link email goes to. */
  replyTo?: string;
}

/**
 * A menu in the site-config YAML (the scaffold's `src/site/site.config.yaml`) that this site's nav
 *  editor manages.
 * @public
 */
export interface NavMenuConfig {
  /** Key within the file's menus map, e.g. "primary". */
  menuName: string;
  /** Sidebar label for the menu. */
  label: string;
  /** Max nesting depth allowed in the editor; defaults to 2. */
  maxDepth?: number;
}

/**
 * How the edit page's preview frame reproduces the live site's content styling. The admin
 * deliberately never loads the site's CSS (chrome isolation), so a design-accurate preview needs
 * the site to name its stylesheets for the preview frame; without this knob the preview renders
 * unstyled markup. The frame's srcdoc paints the body with the site's `--color-base-100`, falling
 * back to white when no named stylesheet defines it, so a site whose stylesheet sets that variable
 * needs no body rule of its own.
 * @remarks
 * Reference each named sheet only through a Vite `?url` import, linked from the site layout's
 * `<svelte:head>`. A layout that also imports the same file statically folds it into the layout's CSS
 * chunk, whose basename differs between the client and server builds, so the URL the server-rendered
 * edit page hands the frame names a file the client build never serves. Even done right, the build
 * ships two hashed copies of the sheet (the page links the client copy, the frame the server copy);
 * that is by design. A `byConcept` override applies key by key over the top-level values: a missing
 * override key keeps the top-level value and only a string replaces it. `editLoad` ships the
 * already-resolved flat shape, so the map never reaches the client.
 * @public
 */
export interface PreviewConfig {
  /**
   * Absolute or root-relative URLs of the site's compiled stylesheets, linked inside the
   *  preview document. A Vite `?url` import of the site's CSS resolves the hashed asset URL.
   */
  stylesheets: string[];
  /**
   * Class list for a wrapper element around the rendered content, reproducing the site's
   *  content container (a prose or measure class). Omitted renders the content bare.
   */
  containerClass?: string;
  /**
   * Per-concept overrides of containerClass, keyed by concept id. An entry's preview resolves
   *  the override for its concept over the top-level value; stylesheets are always shared.
   */
  byConcept?: Record<
    string,
    {
      /** This concept's content wrapper class list, in place of the top-level `containerClass`. */
      containerClass?: string;
    }
  >;
}

/**
 * The flat preview shape `editLoad` ships to the edit page: the top-level `PreviewConfig`
 *  values with the entry's concept override applied, and no `byConcept` map.
 */
export type ResolvedPreview = Omit<PreviewConfig, 'byConcept'>;

/**
 * A site's media configuration (seam 4). A site sets this to turn on R2-backed media: uploads and
 *  content-addressed storage, served at `/media`. Omitting it leaves media off. The engine
 *  normalizes this into a `ResolvedMediaConfig`.
 * @public
 */
export interface MediaConfig {
  /** The R2 bucket binding name on the Worker, e.g. "MEDIA_BUCKET". Required when a site declares media. */
  bucketBinding: string;
}


/**
 * Concept-fixed routing for a normalized concept, resolved from `ConceptConfig.routing`. Posts are
 * dated entries, pages are plain navigable structure, and a `'custom'` concept's pages are served by
 * a route in the site. Not in adapter config.
 * @public
 */
export interface RoutingRule {
  /**
   * The entries have addresses: each resolves at its permalink, reaches the sitemap, and is a link
   *  target. An embedded concept is not routable.
   */
  routable: boolean;
  /** Carries a date (posts). */
  dated: boolean;
  /**
   * A route in the site serves the entries' pages, so the catch-all route leaves them out of its
   *  prerender lists and refuses their addresses. Only a routable concept is site-served.
   */
  siteServed: boolean;
}

/**
 * The engine-internal, uniform view of one concept after normalization (seam 1). The admin
 * nav, the list views, and the editor all read this, never the raw config.
 * @public
 */
export interface ConceptDescriptor {
  /** Concept id, the key under `content`, e.g. "posts". */
  id: string;
  label: string;
  /**
   * The singular noun for the create affordances ("New post"); resolved from `ConceptConfig.singular`,
   *  defaulting to `label` when the config omits it.
   */
  singular: string;
  dir: string;
  routing: RoutingRule;
  /** The resolved permalink pattern, defaulted by `normalizeConcepts`. */
  permalink: string;
  /** Filename date-prefix granularity for a dated concept; resolved by `normalizeConcepts`. */
  datePrefix: DatePrefix;
  /**
   * The concept's fields in normalized form: each descriptor with its record key re-attached as
   *  `name`, derived by `normalizeConcepts` from the concept's `fieldset` record. Every consumer
   *  (the editor form, the form decoder, the media extractor) iterates this array and reads `name`.
   */
  fields: NamedField[];
  /**
   * The concept's source fieldset, carried through so `editLoad` can resolve a create-form's
   *  initial values (a `default: 'today'` date) against a request-time clock via `initialValues`.
   */
  schema: Fieldset;
  /**
   * Frontmatter keys the index copies onto each summary's `summaryFields` record. `normalizeConcepts`
   *  resolves it to `[]` when a concept omits `summaryFields`.
   */
  summaryFields: string[];
  validate(frontmatter: Record<string, unknown>, body: string): ValidationResult;
}

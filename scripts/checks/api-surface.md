GENERATED — run `npm run check:surface -- --update` to regenerate

## `.`

- `AccessMap`: { [x: string]: string[] }
- `AiPosture`: "invite" | "decline"
- `ArrayField`: { type: "array"; default?: undefined; item: TextField | TextareaField | NumberField | SelectField | MultiselectField | UrlField | DateField | BooleanField | IconField | ImageField | ObjectField | ReferenceField | ArrayField; itemLabel?: string; label: string; help?: string; required?: boolean }
- `Backend`: { defaultBranch: string; ephemeral?: true; readFile: (path: string, ref: string) => Promise<string | null>; readEntries: (dir: string, ref: string) => Promise<RepoFile[]>; branchHead: (branch: string) => Promise<string | null>; listBranches: (prefix: string) => Promise<string[]>; commit: (branch: string, changes: FileChange[], author: CommitAuthor, message: string, expectedHead?: string) => Promise<string>; listCommits: (path: string, ref: string, limit: number) => Promise<BackendCommit[]>; createBranch: (name: string, fromBranch: string) => Promise<string>; deleteBranch: (name: string) => Promise<void> }
- `BackendCommit`: { ref: string; author: { name: string; email: string }; date: string }
- `BackendProvider`: { kind: string; branch: string; connect: (env: { GITHUB_APP_PRIVATE_KEY_B64?: string }) => Backend }
- `BlockContext`: { attributes: { [x: string]: string | boolean }; slot: (name: string) => ElementContent[]; items: (name: string) => ElementContent[][]; attr: (key: string) => string | undefined; node: Element }
- `BlockDef`: { name: string; label: string; description: string; insertTemplate?: string; build: (ctx: BlockContext) => Element; hydrate?: boolean | "visible"; defaultIconByRole?: Record<string, string>; use?: string; attributes?: Record<string, FieldDescriptor>; validate?: ((attributes: Record<string, unknown>) => Record<string, string> | undefined); slots?: SlotDef[]; icon?: string; group?: string; hidden?: boolean; preview?: { attributes?: Record<string, string | boolean>; slots?: Record<string, string | string[]> } }
- `BooleanField`: { type: "boolean"; label: string; help?: string; required?: boolean; default?: boolean }
- `BranchExistsError`: typeof BranchExistsError
- `CairnAdapter`: { content: { [x: string]: ConceptConfig<Record<string, FieldDescriptor>> }; roles?: RolesDeclaration; access?: AccessMap; backend: BackendProvider; email: SenderConfig; rendering: { render: SiteRender; blocks?: readonly BlockDef[]; icons?: IconSet; islands?: IslandRegistry }; media?: MediaConfig; aiPosture?: AiPosture; editor?: { preview?: PreviewConfig; nav?: NavMenuConfig[]; supportContact?: string; navLayout?: NavLayout; publishActions?: PublishActionEntry[] } }
- `CairnRef`: { concept: string; id: string }
- `CairnRuntime`: { siteName: string; concepts: ConceptDescriptor[]; roles?: RolesDeclaration; access?: AccessMap; backend: BackendProvider; email: SenderConfig; supportContact?: string; manifestPath: string; mediaManifestPath: string; dictionaryPath: string; media: { enabled: false } | { enabled: true; bucketBinding: string }; navMenus: NavMenuConfig[]; siteConfigPath: string; navLayout?: NavLayout; publishActions?: PublishActionEntry[]; preview?: PreviewConfig; tidy?: TidyConfig; vocabulary: VocabularyEntry[] }
- `canReach`: (access: AccessMap | undefined, editor: Editor, target: string) => boolean
- `Capability`: "owner" | "editor" | "none"
- `CommitAuthor`: { name: string; email: string }
- `CommitConflictError`: typeof CommitConflictError
- `ComposeInput`: { adapter: CairnAdapter; siteConfig: SiteConfig }
- `composeRuntime`: ({ adapter, siteConfig }: ComposeInput) => CairnRuntime
- `ConceptConfig`: { dir: string; label?: string; singular?: string; fields: R; validate?: ((data: Record<string, unknown>, body: string) => Record<string, string> | undefined); routing?: "dated" | "page" | "embedded" | "custom"; permalink?: string; datePrefix?: DatePrefix; summaryFields?: string[] }
- `ConceptDescriptor`: { id: string; label: string; singular: string; dir: string; routing: RoutingRule; permalink: string; datePrefix: "year" | "month" | "day"; fields: NamedField[]; schema: Fieldset<Record<string, FieldDescriptor>>; summaryFields: string[]; validate: (frontmatter: Record<string, unknown>, body: string) => ValidationResult }
- `createGithubApp`: (config: { owner: string; repo: string; branch: string; appId: string; installationId: string }) => GithubAppProvider
- `createRenderer`: (config?: RendererConfig) => Renderer
- `DateField`: { type: "date"; min?: string; max?: string; label: string; help?: string; required?: boolean; default?: string }
- `DatePrefix`: "year" | "month" | "day"
- `defineAccess`: <const A extends AccessMap>(roles: RolesDeclaration | undefined, map: A) => A
- `defineAdapter`: <const A extends CairnAdapter>(adapter: A & { editor?: { navLayout?: KeyedNavLayout<keyof A["content"] & string> } }) => A & Omit<CairnAdapter, keyof A>
- `defineBlock`: <const D extends BlockDef>(def: D) => RegisteredBlock<D>
- `defineConcept`: <const C extends ConceptConfig>(concept: C & { summaryFields?: readonly (keyof C["fields"] & string)[] }) => C
- `defineRoles`: <const R extends RolesDeclaration>(roles: R) => R
- `DocHeading`: { id: string; text: string; depth: number }
- `Editor`: { email: string; displayName: string; role: string; capability: "owner" | "editor" | "none" }
- `EmailSender`: { send: (message: MagicLinkMessage) => Promise<unknown> }
- `FieldDescriptor`: TextField | TextareaField | NumberField | SelectField | MultiselectField | UrlField | DateField | BooleanField | IconField | ImageField | ObjectField | ReferenceField | ArrayField
- `fields`: { text: <const O extends Omit<TextField, "type">>(o: O) => TextField & O; textarea: <const O extends Omit<TextareaField, "type">>(o: O) => TextareaField & O; number: <const O extends Omit<NumberField, "type">>(o: O) => NumberField & O; select: <const O extends Omit<SelectField, "type">>(o: O) => SelectField & O; multiselect: <const O extends Omit<MultiselectField, "type">>(o: O) => MultiselectField & O; url: <const O extends Omit<UrlField, "type">>(o: O) => UrlField & O; date: <const O extends Omit<DateField, "type">>(o: O) => DateField & O; boolean: <const O extends Omit<BooleanField, "type">>(o: O) => BooleanField & O; icon: <const O extends Omit<IconField, "type">>(o: O) => IconField & O; image: <const O extends Omit<ImageField, "type">>(o: O) => ImageField & O; object: <const F extends Record<string, FieldDescriptor>, const O extends Omit<ObjectField, "type" | "fields">>(o: { fields: F } & O) => ObjectField & { fields: F } & O; reference: <const O extends Omit<ReferenceField, "type">>(o: O) => ReferenceField & O; array: <const O extends Omit<ArrayField, "type">>(o: O) => ArrayField & O }
- `Fieldset`: { fields: R; validate: (frontmatter: Record<string, unknown>, body: string) => ValidationResult }
- `FileChange`: { path: string; content: string | null }
- `FragmentResolve`: (id: string) => string | undefined
- `GithubAppProvider`: { kind: "github-app"; owner: string; repo: string; appId: string; installationId: string; branch: string; connect: (env: { GITHUB_APP_PRIVATE_KEY_B64?: string }) => Backend }
- `hasAccessRule`: (access: AccessMap | undefined, target: string) => boolean
- `IconField`: { type: "icon"; label: string; help?: string; required?: boolean; default?: string }
- `IconSet`: { [x: string]: string }
- `ImageField`: { type: "image"; default?: undefined; seo?: boolean; label: string; help?: string; required?: boolean }
- `ImageValue`: { src: string; alt: string; caption?: string; decorative?: boolean }
- `InferFieldset`: S extends Fieldset<infer R extends Record<string, FieldDescriptor>> ? { [K in keyof ({ -readonly [K in keyof RemoveIndex<R> as RemoveIndex<R>[K] extends { required: true } ? K : never]: ValueOf<RemoveIndex<R>[K] extends FieldDescriptor ? RemoveIndex<R>[K] : never> } & { -readonly [K in keyof RemoveIndex<R> as RemoveIndex<R>[K] extends { required: true } ? never : K]?: ValueOf<RemoveIndex<R>[K] extends FieldDescriptor ? RemoveIndex<R>[K] : never> })]: ({ -readonly [K in keyof RemoveIndex<R> as RemoveIndex<R>[K] extends { required: true } ? K : never]: ValueOf<RemoveIndex<R>[K] extends FieldDescriptor ? RemoveIndex<R>[K] : never> } & { -readonly [K in keyof RemoveIndex<R> as RemoveIndex<R>[K] extends { required: true } ? never : K]?: ValueOf<RemoveIndex<R>[K] extends FieldDescriptor ? RemoveIndex<R>[K] : never> })[K] } : S extends Record<string, FieldDescriptor> ? { [K in keyof ({ -readonly [K in keyof RemoveIndex<S> as RemoveIndex<S>[K] extends { required: true } ? K : never]: ValueOf<RemoveIndex<S>[K] extends FieldDescriptor ? RemoveIndex<S>[K] : never> } & { -readonly [K in keyof RemoveIndex<S> as RemoveIndex<S>[K] extends { required: true } ? never : K]?: ValueOf<RemoveIndex<S>[K] extends FieldDescriptor ? RemoveIndex<S>[K] : never> })]: ({ -readonly [K in keyof RemoveIndex<S> as RemoveIndex<S>[K] extends { required: true } ? K : never]: ValueOf<RemoveIndex<S>[K] extends FieldDescriptor ? RemoveIndex<S>[K] : never> } & { -readonly [K in keyof RemoveIndex<S> as RemoveIndex<S>[K] extends { required: true } ? never : K]?: ValueOf<RemoveIndex<S>[K] extends FieldDescriptor ? RemoveIndex<S>[K] : never> })[K] } : never
- `LinkResolve`: (ref: CairnRef) => string | undefined
- `MagicLinkMessage`: { to: string; from: string; subject: string; html: string; text: string; replyTo?: string }
- `Manifest`: { version: 1; entries: ManifestEntry[] }
- `ManifestEntry`: { id: string; concept: string; title: string; date?: string; permalink: string; excerpt?: string; draft: boolean; links: CairnRef[]; mediaRefs?: string[]; references?: ReferenceEdge[]; tags?: string[]; includes?: string[]; publishedAt?: string }
- `MediaConfig`: { bucketBinding: string }
- `MediaResolve`: (ref: MediaRef) => string | undefined
- `MultiselectField`: { type: "multiselect"; options?: readonly string[]; creatable?: boolean; placeholder?: string; taxonomy?: boolean; label: string; help?: string; required?: boolean; default?: readonly string[] }
- `NamedField`: FieldDescriptor & { name: string }
- `NavMenuConfig`: { menuName: string; label: string; maxDepth?: number }
- `NavNode`: { label: string; url?: string; children?: NavNode[] }
- `NumberField`: { type: "number"; min?: number; max?: number; integer?: boolean; label: string; help?: string; required?: boolean; default?: number }
- `ObjectField`: { type: "object"; label?: string; default?: undefined; fields: { [x: string]: FieldDescriptor }; help?: string; required?: boolean }
- `parseMarkdown`: (source: string) => { frontmatter: Record<string, unknown>; body: string }
- `parseSiteConfig`: (raw: string) => SiteConfig
- `PreviewConfig`: { stylesheets: string[]; containerClass?: string; byConcept?: Record<string, { containerClass?: string }> }
- `previewMarkdown`: (def: BlockDef) => string | undefined
- `readMenu`: (config: SiteConfig, name: string, maxDepth: number) => NavNode[]
- `readVocabulary`: (config: SiteConfig) => VocabularyEntry[]
- `ReferenceEdge`: { field: string; concept: string; id: string }
- `ReferenceField`: { type: "reference"; concept: string; label: string; help?: string; required?: boolean; default?: string }
- `RegisteredBlock`: D & { attributeSchema: Fieldset<Record<string, FieldDescriptor>> }
- `Renderer`: { render: (input: RenderInput) => Promise<string>; renderDocument: (input: RenderInput) => Promise<{ html: string; headings: DocHeading[] }> }
- `RendererConfig`: { blocks?: readonly BlockDef[]; resolveMedia?: MediaResolve; tableScroll?: boolean; remarkPlugins?: PluggableList; rehypePlugins?: PluggableList }
- `renderGlyph`: (name: string, icons: IconSet) => Element
- `RenderInput`: ResolveOptions & { body: string; concept?: string; frontmatter?: Record<string, unknown> }
- `RepoFile`: { id: string; name: string; path: string }
- `ResolveOptions`: { resolveLink?: LinkResolve; resolveMedia?: MediaResolve; resolveFragment?: FragmentResolve }
- `RoleDeclaration`: Capability | { capability: Capability; home?: string }
- `RolesDeclaration`: { [x: string]: RoleDeclaration }
- `RoutingRule`: { routable: boolean; dated: boolean; siteServed: boolean }
- `SelectField`: { type: "select"; options: readonly string[]; label: string; help?: string; required?: boolean; default?: string }
- `SenderConfig`: { from: string; replyTo?: string }
- `serializeMarkdown`: (frontmatter: object, body: string) => string
- `SiteConfig`: { siteName: string; description?: string; author?: string; locale?: string; menus?: Record<string, unknown>; tidy?: TidyConfig; vocabulary?: VocabularyEntry[] }
- `SiteRender`: (input: RenderInput) => Promise<string>
- `SlotDef`: { name: string; label: string; kind: "markdown" | "inline" | "repeatable"; required?: boolean; help?: string; itemFields?: Record<string, FieldDescriptor>; itemLabel?: ((item: Record<string, string | boolean>, index: number) => string) }
- `TextareaField`: { type: "textarea"; rows?: number; min?: number; max?: number; length?: number; pattern?: string; label: string; help?: string; required?: boolean; default?: string }
- `TextField`: { type: "text"; min?: number; max?: number; length?: number; pattern?: string; label: string; help?: string; required?: boolean; default?: string }
- `TidyConfig`: { enabled?: boolean; model?: string; conventions?: Partial<TidyConventions> }
- `TidyConventions`: { oxfordComma?: "always" | "complex-only" | "never"; numberStyle?: "under-ten" | "under-hundred" | "always-numerals"; measurements?: "abbreviate" | "spell-out"; percent?: "sign" | "word"; emDash?: "spaced" | "closed"; enDashRanges: boolean; ellipsis?: "single-char" | "three-dots"; timeFormat?: "5 PM" | "5pm" | "5 p.m."; smartQuotes: boolean; brandCaps: boolean }
- `UrlField`: { type: "url"; label: string; help?: string; required?: boolean; default?: string }
- `ValidationIssue`: { path: (string | number)[]; message: string }
- `ValidationResult`: { ok: true; data: Record<string, unknown> } | { ok: false; errors: Record<string, string>; issues?: ValidationIssue[] }
- `VocabularyEntry`: { value: string; label: string }

## `/admin`

- `CairnAdmin`: Component<Props, {}, "">
- `CairnAdminError`: Component<Record<string, never>, {}, "">
- `CairnAdminShell`: Component<Props, {}, "">
- `CsrfField`: Component<Props, {}, "">

## `/admin-toolkit`

- `AdminTable`: Component<Props, {}, "">
- `AdminTableDensity`: "xs" | "sm"
- `EmptyState`: Component<Props, {}, "">
- `EmptyStateHeadingLevel`: "p" | "h1" | "h2" | "h3"
- `FieldLabel`: Component<Props, {}, "">
- `formatCivilDate`: (iso: string | null | undefined, options?: FormatCivilDateOptions) => string
- `FormatCivilDateOptions`: { fallback?: string; locale?: string }
- `ItemLabel`: { one: string; many: string }
- `ListToolbar`: Component<Props, {}, "">
- `ListToolbarAction`: { label: string; onClick: () => void }
- `ListToolbarFilter`: { id: string; label: string; options: ListToolbarFilterOption[]; value: string; onChange: (value: string) => void; defaultValue?: string; promoted?: boolean; display?: "select" | "segmented" | "menu" }
- `ListToolbarFilterOption`: { value: string; label: string; count?: number }
- `MediaLibraryEntry`: { hash: string; slug: string; ext: string; contentType: string; displayName: string; alt: string; width: number | null; height: number | null; bytes: number; createdAt: string }
- `MediaPicker`: Component<Props, {}, "">
- `MediaSelection`: { entry: MediaLibraryEntry; ref: string; alt: string }
- `PageHeader`: Component<Props, {}, "">
- `Pagination`: Component<Props, {}, "">
- `StatusChip`: Component<Props, {}, "">
- `StatusChipRegister`: "quiet" | "warning" | "outline"
- `StatusChipSize`: "xs" | "sm"
- `ToolbarDisclosure`: Component<Props, {}, "">
- `ToolbarDisclosureAriaHaspopup`: "menu" | "listbox" | "dialog" | "grid" | "tree" | "true"
- `ToolbarDisclosurePanelAttrs`: { id: string; hidden: true | undefined }
- `ToolbarDisclosureTriggerAttrs`: { aria-expanded: boolean; aria-controls: string; aria-haspopup: ToolbarDisclosureAriaHaspopup | undefined; onclick: (event: MouseEvent) => void; [key: symbol]: Attachment<HTMLElement> }
- `Tooltip`: Component<Props, {}, "">

## `/ambient`

- `App.Locals`: { cairnEditor?: Editor | null; cairnBackend?: Backend; cairnAuditSink?: AdminActionAuditSink; cairnAccess?: AccessMap; cairnIdentity?: { label: string; logoutUrl: string } }

## `/auth-crypto`

- `buildCookieName`: (base: string, secure: boolean) => string
- `compareTokens`: (a: string, b: string) => boolean
- `generateToken`: () => string
- `hashToken`: (token: string) => Promise<string>

## `/cloudflare`

- `RateLimitLike`: { limit: (options: { key: string }) => Promise<{ success: boolean }> }
- `RateLimitOutcome`: { outcome: "allowed" } | { outcome: "limited"; key: string } | { outcome: "no-binding" } | { outcome: "failed"; error: unknown }
- `resolveRateLimit`: (binding: RateLimitLike | undefined, keys: string | string[]) => Promise<RateLimitOutcome>
- `verifyTurnstile`: (token: string, secret: string, opts?: VerifyTurnstileOptions) => Promise<boolean>
- `VerifyTurnstileOptions`: { ip?: string; hostname?: string; action?: string }

## `/delivery`

- `buildICalendarResponse`: (calendar: ICalendar) => Response
- `buildJsonFeedResponse`: (channel: FeedChannel, items: FeedItem[]) => Response
- `buildMarkdownResponse`: (opts: { body: string }) => Response
- `buildRobotsResponse`: (opts: { sitemapUrl: string; disallow?: string[]; posture?: AiPosture }) => Response
- `buildRssResponse`: (channel: FeedChannel, items: FeedItem[]) => Response
- `buildSeoMeta`: (input: SeoInput) => SeoMeta
- `buildSiteDescriptors`: (adapter: CairnAdapter) => ConceptDescriptor[]
- `buildSitemapResponse`: (urls: SitemapUrl[]) => Response
- `buildSitemapView`: (site: UntypedSiteResolver, descriptors: ConceptDescriptor[], origin: string, extraRoutes?: string[]) => SitemapUrl[]
- `ContentEntry`: { frontmatter: F; body: string; concept: string; id: string; slug: string; permalink: string; title: string; date?: string; updated?: string; tags: string[]; excerpt: string; wordCount: number; draft: boolean; summaryFields: { [x: string]: unknown } }
- `ContentIndex`: { all: (opts?: { includeDrafts?: boolean }) => ContentSummary[]; byId: (id: string) => ContentEntry<F> | undefined; byTag: (tag: string, opts?: { includeDrafts?: boolean }) => ContentSummary[]; allTags: () => { tag: string; count: number }[]; adjacent: (id: string) => { newer?: ContentSummary; older?: ContentSummary }; problems: () => ContentProblem[] }
- `ContentProblem`: { id: string; draft: boolean; errors: { [x: string]: string } }
- `ContentSummary`: { concept: string; id: string; slug: string; permalink: string; title: string; date?: string; updated?: string; tags: string[]; excerpt: string; wordCount: number; draft: boolean; summaryFields: { [x: string]: unknown } }
- `createFragmentResolver`: (site: UntypedSiteResolver) => FragmentResolve
- `createLinkResolver`: (site: UntypedSiteResolver) => LinkResolve
- `createPublicRoutes`: <S extends SiteResolver>(config: PublicRoutesConfig<S>) => PublicRoutes<S>
- `createSiteResolver`: <const A extends CairnAdapter>(adapter: A, files: Record<string, string>) => SiteResolver<A>
- `EntryData`: S extends TypedSiteResolver<infer A extends CairnAdapter> ? { [K in keyof A["content"] & string]: ConceptEntryData<K, ConceptFrontmatter<A, K>> }[keyof A["content"] & string] : ConceptEntryData<string, Record<string, unknown>>
- `EntryRef`: { concept: string; id: string; title: string; permalink: string; excerpt?: string }
- `FeedChannel`: { title: string; description: string; siteUrl: string; feedUrl: string; language?: string; author?: { name: string; email?: string } }
- `FeedItem`: { title: string; url: string; date?: string; updated?: string; summary: string; contentHtml?: string; tags?: string[] }
- `ICalendar`: { name: string; productId: string; stamp?: Date; events: ICalendarEvent[] }
- `ICalendarEvent`: { uid: string; summary: string; location?: string; description?: string; url?: string; status?: "cancelled" } & ({ start: `${number}-${number}-${number}`; end?: `${number}-${number}-${number}` } | { start: Date; end?: Date })
- `PublicRoutes`: { entryLoad: (event: { url: URL }) => Promise<EntryData<S>>; entries: () => { path: string }[]; markdownEntries: () => { path: string }[]; markdownLoad: (event: { url: URL }) => Promise<{ body: string }> }
- `PublicRoutesConfig`: { site: S; render: (input: RenderInput) => Promise<string>; origin: string; siteName: string; description: string; feeds?: { rss?: string; json?: string }; defaultImage?: string; resolveMedia: MediaResolve | null }
- `readSeoFields`: (frontmatter: Record<string, unknown>) => SeoFields
- `resolveImageUrl`: (image: string, origin: string) => string | undefined
- `resolveReferences`: (site: UntypedSiteResolver, descriptor: ConceptDescriptor, frontmatter: Record<string, unknown>) => Record<string, EntryRef | EntryRef[]>
- `SeoFields`: { description?: string; image?: string; robots?: string; author?: string }
- `SeoInput`: { title: string; description: string; canonicalUrl: string; siteName: string; type?: "website" | "article"; published?: string; modified?: string; feeds?: { rss?: string; json?: string }; image?: string; imageAlt?: string; robots?: string; author?: string }
- `SeoMeta`: { title: string; meta: { name?: string; property?: string; content: string }[]; links: { rel: string; type?: string; href: string; title?: string }[]; jsonLd: { [x: string]: unknown } }
- `SitemapUrl`: { loc: string; lastmod?: string }
- `SiteResolver`: string extends keyof A["content"] ? UntypedSiteResolver : TypedSiteResolver<A>
- `TypedSiteResolver`: { concept: <K extends keyof A["content"] & string>(id: K) => ContentIndex<NonNullable<A["content"][K]> extends ConceptConfig<infer S extends Record<string, FieldDescriptor>> ? InferFieldset<S> : Record<string, unknown>>; byPermalink: (path: string) => ContentEntry<Record<string, unknown>> | undefined; paths: () => { path: string }[]; all: () => ContentSummary[]; routable: (id: string) => boolean; siteServed: (id: string) => boolean }
- `UntypedSiteResolver`: { byPermalink: (path: string) => ContentEntry<Record<string, unknown>> | undefined; paths: () => { path: string }[]; concept: (id: string) => ContentIndex<Record<string, unknown>> | undefined; all: () => ContentSummary[]; routable: (id: string) => boolean; siteServed: (id: string) => boolean }

## `/islands`

- `hydrateIslands`: (islands: IslandRegistry, root?: ParentNode) => void
- `IslandRegistry`: { [x: string]: Component<Record<string, unknown>, {}, string> }

## `/log`

- `CAIRN_LOG_EVENTS`: readonly ["auth.link.requested", "auth.link.refused", "auth.link.send_failed", "auth.link.sent", "auth.token.minted", "auth.token.rebound", "auth.token.confirmed", "auth.session.created", "auth.session.destroyed", "auth.session.destroy_failed", "auth.rate_limited", "auth.rate_limit_failed", "commit.succeeded", "commit.failed", "commit.reverted", "commit.refused", "config.invalid", "config.missing", "config.access_unmapped", "config.unread", "content.field_unmarked", "content.field_undeclared", "content.entry_invalid", "content.directive_unknown", "entry.published", "entry.discarded", "preview.token.minted", "preview.token.revoked", "preview.cleanup_failed", "preview.refused", "publish.failed", "publish.address_collided", "rename.address_collided", "entry.delete_refused", "entry.rename_refused", "entry.reference_check_failed", "entry.save_prior_read_failed", "github.unreachable", "health.failed", "guard.refused", "media.uploaded", "media.upload_failed", "media.delivery_failed", "media.orphans_reconciled", "media.resolve_missing", "include.missing", "include.read_failed", "media.deleted", "media.delete_refused", "media.bulk_deleted", "media.orphans_purged", "media.replaced", "media.replace_refused", "media.alt_propagated", "editor.added", "editor.removed", "editor.role_changed", "auth.role.unknown", "auth.identity.unknown", "auth.access.refused", "dictionary.added", "dictionary.add_conflict", "tidy.succeeded", "tidy.failed", "tidy.refused", "tidy.empty", "admin.attention_failed", "admin.action.audited", "admin.action.unaudited", "admin.action.session_absent", "admin.action.csrf_refused", "admin.action.failed", "admin.action.rate_limit_absent", "admin.action.rate_limit_failed", "admin.action.rate_limited", "admin.action.misconfigured", "audit.sink.call_failed", "turnstile.verify_failed", "audit.sink.write_failed"]
- `CairnLogEvent`: "auth.link.requested" | "auth.link.refused" | "auth.link.send_failed" | "auth.link.sent" | "auth.token.minted" | "auth.token.rebound" | "auth.token.confirmed" | "auth.session.created" | "auth.session.destroyed" | "auth.session.destroy_failed" | "auth.rate_limited" | "auth.rate_limit_failed" | "commit.succeeded" | "commit.failed" | "commit.reverted" | "commit.refused" | "config.invalid" | "config.missing" | "config.access_unmapped" | "config.unread" | "content.field_unmarked" | "content.field_undeclared" | "content.entry_invalid" | "content.directive_unknown" | "entry.published" | "entry.discarded" | "preview.token.minted" | "preview.token.revoked" | "preview.cleanup_failed" | "preview.refused" | "publish.failed" | "publish.address_collided" | "rename.address_collided" | "entry.delete_refused" | "entry.rename_refused" | "entry.reference_check_failed" | "entry.save_prior_read_failed" | "github.unreachable" | "health.failed" | "guard.refused" | "media.uploaded" | "media.upload_failed" | "media.delivery_failed" | "media.orphans_reconciled" | "media.resolve_missing" | "include.missing" | "include.read_failed" | "media.deleted" | "media.delete_refused" | "media.bulk_deleted" | "media.orphans_purged" | "media.replaced" | "media.replace_refused" | "media.alt_propagated" | "editor.added" | "editor.removed" | "editor.role_changed" | "auth.role.unknown" | "auth.identity.unknown" | "auth.access.refused" | "dictionary.added" | "dictionary.add_conflict" | "tidy.succeeded" | "tidy.failed" | "tidy.refused" | "tidy.empty" | "admin.attention_failed" | "admin.action.audited" | "admin.action.unaudited" | "admin.action.session_absent" | "admin.action.csrf_refused" | "admin.action.failed" | "admin.action.rate_limit_absent" | "admin.action.rate_limit_failed" | "admin.action.rate_limited" | "admin.action.misconfigured" | "audit.sink.call_failed" | "turnstile.verify_failed" | "audit.sink.write_failed"
- `createLogger`: <Event extends string>(options?: { redactKeys?: readonly string[] }) => { info(event: Event, fields?: Record<string, unknown>): void; warn(event: Event, fields?: Record<string, unknown>): void; error(event: Event, fields?: Record<string, unknown>): void }
- `REDACTED_LOG_KEYS`: readonly string[]

## `/media`

- `createMediaResolver`: (media: MediaConfig | undefined, manifest: MediaManifest, opts?: { strict?: boolean }) => MediaResolve
- `MediaEntry`: { hash: string; sha256: string; slug: string; displayName: string; originalFilename: string; alt: string; ext: string; contentType: string; bytes: number; width: number | null; height: number | null; createdAt: string }
- `MediaManifest`: { [x: string]: MediaEntry }
- `MediaRef`: { slug: string | null; hash: string }
- `readCommittedManifest`: (globResult: Record<string, unknown>) => MediaManifest

## `/public`

- `CairnHead`: Component<$$ComponentProps, {}, "">
- `PreviewBanner`: Component<Props, {}, "">

## `/reproductions`

- `getStory`: (id: string) => ReproStory
- `ReproContext`: Component<Props, {}, "">
- `ReproStory`: { id: string; component: Component<Record<string, unknown>, {}, string>; host: "shell" | "bare"; shellData?: Partial<{ public: false; siteName: string; user: { displayName: string; email: string; role: string; capability: Capability }; concepts: NavConcept[]; nav: ResolvedNavLayout; pathname: string; theme: "cairn-admin" | "cairn-admin-dark"; collapsedNav: string[] | null; csrf: string; pendingEntries: Promise<{ concept: string; id: string; title: string }[] | null>; contentEphemeral?: true; attention: Record<string, { count: number; label: string }> }>; props: { [x: string]: unknown }; context?: Record<string | symbol, unknown>; settle?: ((root: HTMLElement) => Promise<void>); pose?: ((root: HTMLElement, instance: ReproInstance) => Promise<void>); markers?: { n: number; anchor: string; key: string }[] }

## `/reproductions/manifest`

- `fixtureMediaFiles`: string[]
- `manifest`: ReproManifestEntry[]
- `ReproHeights`: { column?: number; wide?: number; desktop?: number; narrow?: number }
- `ReproManifestEntry`: { id: string; heights: ReproHeights; markerKeys: string[]; pose: boolean; host: "shell" | "bare"; ownThemeRoot: boolean }
- `validateReproFence`: (body: string, manifest: ReproManifestEntry[], options?: ValidateReproFenceOptions) => { issues: string[] }
- `ValidateReproFenceOptions`: { altPrefix?: RegExp; maxAltLength?: number; extraKeys?: string[] }

## `/scaffold`

- `cloudflareConfig`: (record: Pick<SiteRecord, "deploy">, resources: CloudflareResources) => string
- `CloudflareResources`: { workerName: string; authDatabase: { name: string; id: string }; mediaBucket: string; accountId?: string }
- `shellFor`: (route: string, record: Pick<SiteRecord, "theme">, options?: ShellOptions) => string
- `ShellOptions`: { takenOver?: readonly string[] }
- `SiteFile`: (SiteFileBase & { readonly kind: SiteFileKind; readonly text: string; readonly feature?: string; readonly source?: undefined }) | (SiteFileBase & { readonly kind: "owner"; readonly source: string; readonly text?: undefined; readonly feature?: undefined })
- `SiteFileKind`: "owner" | "shell" | "generated"
- `siteFiles`: (record: SiteRecord, options?: SiteFilesOptions) => SiteFile[]
- `SiteFilesOptions`: { resources?: CloudflareResources; set?: readonly string[]; takenOver?: readonly string[] }

## `/stock/admin`

- `adminActions`: { confirm: (event: CairnEvent) => Promise<ActionFailure<{ error: string }>>; request: (event: CairnEvent) => Promise<LoginRequestOutcome | ActionFailure<{ error: string }>>; logout: (event: CairnEvent) => Promise<ActionFailure<{ error: string }>>; create: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; save: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; settingsSave: (event: CairnEvent) => Promise<ActionFailure<SettingsSaveFailure> | ActionFailure<{ error: string }>>; vocabularySave: (event: CairnEvent) => Promise<ActionFailure<VocabularySaveFailure> | ActionFailure<{ error: string }>>; upload: (event: CairnEvent) => Promise<ActionFailure<MediaUploadFailure> | UploadResult | ActionFailure<{ error: string }>>; publish: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; discard: (event: CairnEvent) => Promise<ActionFailure<{ error: string }>>; rename: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; previewMint: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | { url: string; expiresAt: number } | ActionFailure<{ error: string }>>; previewRevoke: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | { count: number } | ActionFailure<{ error: string }>>; revert: (event: CairnEvent) => Promise<ActionFailure<RevertOutcome> | ActionFailure<{ error: string }>>; dictionaryAdd: (event: CairnEvent) => Promise<ActionFailure<DictionaryAddFailure> | DictionaryAddResult | ActionFailure<{ error: string }>>; tidy: (event: CairnEvent) => Promise<ActionFailure<TidyFailure> | TidyResult | ActionFailure<{ error: string }>>; delete: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; mediaUpload: (event: CairnEvent) => Promise<ActionFailure<MediaUploadFailure> | UploadResult | ActionFailure<{ error: string }>>; mediaLibraryUpload: (event: CairnEvent) => Promise<ActionFailure<MediaUploadFailure> | UploadResult | ActionFailure<{ error: string }>>; publishAll: (event: CairnEvent) => Promise<ActionFailure<{ error: string }>>; editorAdd: (event: CairnEvent) => Promise<{ ok: true } | ActionFailure<EditorActionFailure> | ActionFailure<{ error: string }>>; editorRemove: (event: CairnEvent) => Promise<ActionFailure<EditorActionFailure> | { ok: true } | ActionFailure<{ error: string }>>; editorSetRole: (event: CairnEvent) => Promise<ActionFailure<EditorActionFailure> | { ok: true } | ActionFailure<{ error: string }>> }
- `adminLoad`: (event: CairnEvent) => Promise<AdminData>
- `shellLoad`: (event: CairnEvent) => Promise<{ shell: AdminShellData }>

## `/stock/archive`

- `ARCHIVE_PAGE_SIZE`: 13
- `ArchivePage`: { page: number; totalPages: number; years: ArchiveYearGroup[] }
- `ArchiveYearGroup`: { year: string; entries: ContentSummary[] }
- `paginateArchive`: (entries: ContentSummary[], page: number, pageSize?: number) => ArchivePage

## `/stock/archive-page`

- `ArchivePageData`: { archive: ArchivePage; home?: true }
- `archivePageEntries`: () => { page: string }[]
- `archivePageLoad`: ({ params }: { params: { page: string } }) => ArchivePageData

## `/stock/concept-entry`

- `conceptEntryLoad`: (kind: string, event: { url: URL }) => Promise<ConceptEntryData<string, Record<string, unknown>>>

## `/stock/date`

- `formatDate`: (iso: string) => string

## `/stock/directives/banner-expiry`

- `isBannerExpired`: (expires: string | undefined, now?: Date) => boolean

## `/stock/directives/compose`

- `composeBlocks`: (icons: IconSet, renderers: Partial<Record<"callout" | "alert" | "icon" | "video" | "pull-quote" | "cta" | "micro-cta" | "faq" | "banner" | "cards", DirectiveRenderer>>) => ({ build: (ctx: BlockContext) => Element; name: "callout"; label: "Callout"; description: "A highlighted note with an optional icon."; use: "Draw the reader to one important idea."; group: "Callouts"; icon: "callout"; preview: { readonly attributes: { readonly tone: "note" }; readonly slots: { readonly title: "A worked example"; readonly body: "This is what the callout looks like while you fill it in."; readonly points: ["First takeaway", "Second takeaway"] } }; attributes: { readonly tone: SelectField & { readonly label: "Tone"; readonly required: true; readonly options: readonly ["note", "tip", "warning"] }; readonly icon: IconField & { readonly label: "Icon" } }; slots: [{ readonly name: "title"; readonly label: "Title"; readonly kind: "inline"; readonly required: true }, { readonly name: "body"; readonly label: "Body"; readonly kind: "markdown" }, { readonly name: "points"; readonly label: "Points"; readonly kind: "repeatable"; readonly itemFields: { readonly text: TextField & { readonly label: "Item" } } }]; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "alert"; label: "Alert"; description: "A bordered note whose icon defaults from its role."; use: "Flag a caution in the flow of a post."; group: "Notices"; icon: "alert"; defaultIconByRole: { readonly caution: "leaf" }; preview: { readonly attributes: { readonly role: "caution" }; readonly slots: { readonly title: "Check the trailhead first"; readonly body: "This is what the alert looks like while you fill it in." } }; attributes: { readonly role: SelectField & { readonly label: "Role"; readonly options: readonly ["note", "caution"] }; readonly icon: IconField & { readonly label: "Icon" } }; slots: [{ readonly name: "title"; readonly label: "Title"; readonly kind: "inline"; readonly required: true }, { readonly name: "body"; readonly label: "Body"; readonly kind: "markdown" }]; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "icon"; label: "Icon"; description: "A single glyph from the site icon set, for a note that wants a small marker."; use: "Mark a short standalone line without wrapping it in a card."; group: "Notices"; icon: "flag"; preview: { readonly attributes: { readonly name: "flag" } }; attributes: { readonly name: IconField & { readonly label: "Icon"; readonly required: true } }; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "video"; label: "Video"; description: "A link out to a YouTube or Vimeo video, with no third-party request until the reader clicks through."; use: "Point to an off-site video without loading a third-party player on every page view."; group: "Media"; icon: "play"; preview: { readonly attributes: { readonly url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"; readonly title: "A short walkthrough" } }; attributes: { readonly url: UrlField & { readonly label: "Video URL"; readonly required: true; readonly help: "A YouTube or Vimeo link." }; readonly title: TextField & { readonly label: "Title"; readonly required: true } }; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "pull-quote"; label: "Pull quote"; description: "One striking sentence, pulled out of the flow and set large."; use: "Land a single sentence hard, once per post at most."; group: "Quotes"; icon: "quote"; preview: { readonly slots: { readonly title: "Write the post you wish someone had handed you on your first day." } }; attributes: { readonly attribution: TextField & { readonly label: "Attribution" } }; slots: [{ readonly name: "title"; readonly label: "Quote"; readonly kind: "inline"; readonly required: true }]; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "cta"; label: "Call to action"; description: "A single prominent link, for pointing the reader at the one next step that matters."; use: "Send the reader toward one destination: another post, an external tool, a signup form."; group: "Actions"; icon: "arrow-right"; preview: { readonly attributes: { readonly label: "Read the guide"; readonly url: "https://example.com"; readonly variant: "primary" } }; attributes: { readonly label: TextField & { readonly label: "Label"; readonly required: true }; readonly url: UrlField & { readonly label: "URL"; readonly required: true }; readonly variant: SelectField & { readonly label: "Variant"; readonly options: readonly ["primary", "secondary"] } }; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "micro-cta"; label: "Micro CTA"; description: "A compact pointer link, for further reading at the end of a section."; use: "Point the reader at one related page without the weight of a full call to action."; group: "Actions"; icon: "arrow-right"; preview: { readonly attributes: { readonly label: "Read the guide"; readonly url: "https://example.com"; readonly note: "a short gloss on the link" } }; attributes: { readonly label: TextField & { readonly label: "Label"; readonly required: true }; readonly url: UrlField & { readonly label: "URL"; readonly required: true }; readonly note: TextField & { readonly label: "Note" } }; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "faq"; label: "FAQ question"; description: "One question and its answer, on a native disclosure widget."; use: "Answer a question a reader is likely to have without lengthening the main flow."; group: "Structure"; icon: "chevron-down"; preview: { readonly attributes: { readonly question: "Does this work without JavaScript?" }; readonly slots: { readonly body: "Yes. The disclosure is native `<details>`/`<summary>`." } }; attributes: { readonly question: TextField & { readonly label: "Question"; readonly required: true } }; slots: [{ readonly name: "body"; readonly label: "Answer"; readonly kind: "markdown"; readonly required: true }]; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "banner"; label: "Announcement banner"; description: "A time-boxed announcement that removes itself once its expiry date passes."; use: "Post a launch, a closure, or any other announcement that should not linger past its date."; group: "Notices"; icon: "flag"; hydrate: true; insertTemplate: ":::banner{message=\"Announcement text\" expires=\"2026-12-31\"}\n:::"; preview: { readonly attributes: { readonly message: "The trailhead lot reopens in the spring."; readonly expires: "2999-01-01" } }; attributes: { readonly message: TextField & { readonly label: "Announcement"; readonly required: true }; readonly expires: DateField & { readonly label: "Expires"; readonly required: true; readonly help: "The banner shows through the end of this date, then renders nothing." } }; attributeSchema: Fieldset<Record<string, FieldDescriptor>> } | { build: (ctx: BlockContext) => Element; name: "cards"; label: "Cards"; description: "A grid of short cards, each with an optional picture, a title, and a line of text."; use: "Lay out a few parallel items, such as programs or places, side by side."; group: "Structure"; preview: { readonly attributes: { readonly columns: "4" }; readonly slots: { readonly items: ["[Junior program](https://example.com/programs/junior) Ages 10 to 16, Saturdays at ten.", "[Race team](https://example.com/programs/race-team) Training five days a week, December to March.", "[Masters](https://example.com/programs/masters) Coached technique sessions for every pace.", "**Where we meet** The Kincaid Park chalet, by the stadium lot."] } }; attributes: { readonly columns: SelectField & { readonly label: "Columns"; readonly options: string[] } }; slots: [{ readonly name: "items"; readonly label: "Cards"; readonly kind: "repeatable"; readonly help: "One card per line: an optional image, then a link or bold text as the title, then the text."; readonly itemFields: { readonly text: TextField & { readonly label: "Card" } } }]; attributeSchema: Fieldset<Record<string, FieldDescriptor>> })[]
- `DirectiveRenderer`: (ctx: BlockContext) => Element
- `DirectiveRenderers`: { callout?: DirectiveRenderer; alert?: DirectiveRenderer; icon?: DirectiveRenderer; video?: DirectiveRenderer; "pull-quote"?: DirectiveRenderer; cta?: DirectiveRenderer; "micro-cta"?: DirectiveRenderer; faq?: DirectiveRenderer; banner?: DirectiveRenderer; cards?: DirectiveRenderer }

## `/stock/directives/vocabulary`

- `DirectiveKit`: { icons: { [x: string]: string }; makeIcon: (name: string, role?: string) => Element }
- `DirectiveName`: "callout" | "alert" | "icon" | "video" | "pull-quote" | "cta" | "micro-cta" | "faq" | "banner" | "cards"
- `vocabulary`: { callout: () => RegisteredBlock<{ readonly name: "callout"; readonly label: "Callout"; readonly description: "A highlighted note with an optional icon."; readonly use: "Draw the reader to one important idea."; readonly group: "Callouts"; readonly icon: "callout"; readonly preview: { readonly attributes: { readonly tone: "note" }; readonly slots: { readonly title: "A worked example"; readonly body: "This is what the callout looks like while you fill it in."; readonly points: ["First takeaway", "Second takeaway"] } }; readonly build: (ctx: BlockContext) => Element; readonly attributes: { readonly tone: SelectField & { readonly label: "Tone"; readonly required: true; readonly options: readonly ["note", "tip", "warning"] }; readonly icon: IconField & { readonly label: "Icon" } }; readonly slots: [{ readonly name: "title"; readonly label: "Title"; readonly kind: "inline"; readonly required: true }, { readonly name: "body"; readonly label: "Body"; readonly kind: "markdown" }, { readonly name: "points"; readonly label: "Points"; readonly kind: "repeatable"; readonly itemFields: { readonly text: TextField & { readonly label: "Item" } } }] }>; alert: ({ makeIcon }: DirectiveKit) => RegisteredBlock<{ readonly name: "alert"; readonly label: "Alert"; readonly description: "A bordered note whose icon defaults from its role."; readonly use: "Flag a caution in the flow of a post."; readonly group: "Notices"; readonly icon: "alert"; readonly defaultIconByRole: { readonly caution: "leaf" }; readonly preview: { readonly attributes: { readonly role: "caution" }; readonly slots: { readonly title: "Check the trailhead first"; readonly body: "This is what the alert looks like while you fill it in." } }; readonly build: (ctx: BlockContext) => Element; readonly attributes: { readonly role: SelectField & { readonly label: "Role"; readonly options: readonly ["note", "caution"] }; readonly icon: IconField & { readonly label: "Icon" } }; readonly slots: [{ readonly name: "title"; readonly label: "Title"; readonly kind: "inline"; readonly required: true }, { readonly name: "body"; readonly label: "Body"; readonly kind: "markdown" }] }>; icon: ({ icons, makeIcon }: DirectiveKit) => RegisteredBlock<{ readonly name: "icon"; readonly label: "Icon"; readonly description: "A single glyph from the site icon set, for a note that wants a small marker."; readonly use: "Mark a short standalone line without wrapping it in a card."; readonly group: "Notices"; readonly icon: "flag"; readonly preview: { readonly attributes: { readonly name: "flag" } }; readonly attributes: { readonly name: IconField & { readonly label: "Icon"; readonly required: true } }; readonly build: (ctx: BlockContext) => Element }>; video: ({ makeIcon }: DirectiveKit) => RegisteredBlock<{ readonly name: "video"; readonly label: "Video"; readonly description: "A link out to a YouTube or Vimeo video, with no third-party request until the reader clicks through."; readonly use: "Point to an off-site video without loading a third-party player on every page view."; readonly group: "Media"; readonly icon: "play"; readonly preview: { readonly attributes: { readonly url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"; readonly title: "A short walkthrough" } }; readonly attributes: { readonly url: UrlField & { readonly label: "Video URL"; readonly required: true; readonly help: "A YouTube or Vimeo link." }; readonly title: TextField & { readonly label: "Title"; readonly required: true } }; readonly build: (ctx: BlockContext) => Element }>; 'pull-quote': () => RegisteredBlock<{ readonly name: "pull-quote"; readonly label: "Pull quote"; readonly description: "One striking sentence, pulled out of the flow and set large."; readonly use: "Land a single sentence hard, once per post at most."; readonly group: "Quotes"; readonly icon: "quote"; readonly preview: { readonly slots: { readonly title: "Write the post you wish someone had handed you on your first day." } }; readonly attributes: { readonly attribution: TextField & { readonly label: "Attribution" } }; readonly slots: [{ readonly name: "title"; readonly label: "Quote"; readonly kind: "inline"; readonly required: true }]; readonly build: (ctx: BlockContext) => Element }>; cta: ({ makeIcon }: DirectiveKit) => RegisteredBlock<{ readonly name: "cta"; readonly label: "Call to action"; readonly description: "A single prominent link, for pointing the reader at the one next step that matters."; readonly use: "Send the reader toward one destination: another post, an external tool, a signup form."; readonly group: "Actions"; readonly icon: "arrow-right"; readonly preview: { readonly attributes: { readonly label: "Read the guide"; readonly url: "https://example.com"; readonly variant: "primary" } }; readonly attributes: { readonly label: TextField & { readonly label: "Label"; readonly required: true }; readonly url: UrlField & { readonly label: "URL"; readonly required: true }; readonly variant: SelectField & { readonly label: "Variant"; readonly options: readonly ["primary", "secondary"] } }; readonly build: (ctx: BlockContext) => Element }>; 'micro-cta': ({ makeIcon }: DirectiveKit) => RegisteredBlock<{ readonly name: "micro-cta"; readonly label: "Micro CTA"; readonly description: "A compact pointer link, for further reading at the end of a section."; readonly use: "Point the reader at one related page without the weight of a full call to action."; readonly group: "Actions"; readonly icon: "arrow-right"; readonly preview: { readonly attributes: { readonly label: "Read the guide"; readonly url: "https://example.com"; readonly note: "a short gloss on the link" } }; readonly attributes: { readonly label: TextField & { readonly label: "Label"; readonly required: true }; readonly url: UrlField & { readonly label: "URL"; readonly required: true }; readonly note: TextField & { readonly label: "Note" } }; readonly build: (ctx: BlockContext) => Element }>; faq: ({ makeIcon }: DirectiveKit) => RegisteredBlock<{ readonly name: "faq"; readonly label: "FAQ question"; readonly description: "One question and its answer, on a native disclosure widget."; readonly use: "Answer a question a reader is likely to have without lengthening the main flow."; readonly group: "Structure"; readonly icon: "chevron-down"; readonly preview: { readonly attributes: { readonly question: "Does this work without JavaScript?" }; readonly slots: { readonly body: "Yes. The disclosure is native `<details>`/`<summary>`." } }; readonly attributes: { readonly question: TextField & { readonly label: "Question"; readonly required: true } }; readonly slots: [{ readonly name: "body"; readonly label: "Answer"; readonly kind: "markdown"; readonly required: true }]; readonly build: (ctx: BlockContext) => Element }>; banner: () => RegisteredBlock<{ readonly name: "banner"; readonly label: "Announcement banner"; readonly description: "A time-boxed announcement that removes itself once its expiry date passes."; readonly use: "Post a launch, a closure, or any other announcement that should not linger past its date."; readonly group: "Notices"; readonly icon: "flag"; readonly hydrate: true; readonly insertTemplate: ":::banner{message=\"Announcement text\" expires=\"2026-12-31\"}\n:::"; readonly preview: { readonly attributes: { readonly message: "The trailhead lot reopens in the spring."; readonly expires: "2999-01-01" } }; readonly attributes: { readonly message: TextField & { readonly label: "Announcement"; readonly required: true }; readonly expires: DateField & { readonly label: "Expires"; readonly required: true; readonly help: "The banner shows through the end of this date, then renders nothing." } }; readonly build: (ctx: BlockContext) => Element }>; cards: () => RegisteredBlock<{ readonly name: "cards"; readonly label: "Cards"; readonly description: "A grid of short cards, each with an optional picture, a title, and a line of text."; readonly use: "Lay out a few parallel items, such as programs or places, side by side."; readonly group: "Structure"; readonly preview: { readonly attributes: { readonly columns: "4" }; readonly slots: { readonly items: ["[Junior program](https://example.com/programs/junior) Ages 10 to 16, Saturdays at ten.", "[Race team](https://example.com/programs/race-team) Training five days a week, December to March.", "[Masters](https://example.com/programs/masters) Coached technique sessions for every pace.", "**Where we meet** The Kincaid Park chalet, by the stadium lot."] } }; readonly attributes: { readonly columns: SelectField & { readonly label: "Columns"; readonly options: string[] } }; readonly slots: [{ readonly name: "items"; readonly label: "Cards"; readonly kind: "repeatable"; readonly help: "One card per line: an optional image, then a link or bold text as the title, then the text."; readonly itemFields: { readonly text: TextField & { readonly label: "Card" } } }]; readonly build: (ctx: BlockContext) => Element }> }

## `/stock/entry`

- `EntryPageData`: ConceptEntryData<string, Record<string, unknown>> & { references: Record<string, EntryRef | EntryRef[]> }
- `entryPageEntries`: () => { path: string }[]
- `entryPageLoad`: ({ url }: { url: URL }) => Promise<EntryPageData>

## `/stock/entry-data`

- `WithConceptAndEntry`: { concept: string; entry: { frontmatter: Record<string, unknown> } }
- `withReferences`: <T extends WithConceptAndEntry>(data: T) => T & { references: Record<string, EntryRef | EntryRef[]> }

## `/stock/feed`

- `buildFeedItems`: () => Promise<FeedItem[]>
- `jsonFeed`: () => Promise<Response>
- `rssFeed`: () => Promise<Response>

## `/stock/feed-items`

- `feedItemsFrom`: ({ site, origin, render, resolveMedia, }: FeedSource) => Promise<FeedItem[]>
- `FeedSource`: { site: UntypedSiteResolver; origin: string; render: (input: RenderInput) => Promise<string>; resolveMedia: (ref: MediaRef) => string | undefined }

## `/stock/health`

- `healthCheck`: RequestHandler

## `/stock/home`

- `buildHomeData`: (html: string, posts: ContentSummary[]) => HomeData
- `HomeArchiveData`: { featured: ContentSummary | undefined; archive: ArchivePage; vocabulary: VocabularyEntry[]; seo: SeoMeta; description: string }
- `HomeData`: { posts: ContentSummary[]; archiveUrl: string; before: string; after: string }
- `HomeLoadData`: HomePageData | HomeArchiveData
- `HomePageData`: ConceptEntryData<string, Record<string, unknown>> & { references: Record<string, EntryRef | EntryRef[]>; canonicalUrl: string; seo: SeoMeta; home: HomeData }
- `load`: () => Promise<HomeLoadData>
- `splitAtLastRule`: (html: string) => SplitBody
- `SplitBody`: { before: string; after: string }

## `/stock/hooks`

- `createSiteHandle`: (config?: SiteHandleConfig) => Handle
- `handle`: Handle
- `SiteHandleConfig`: { guard?: Omit<AuthGuardConfig, "runtime">; before?: readonly Handle[] }

## `/stock/layout`

- `LayoutData`: { hasIslands: boolean; nav: NavNode[]; footerNav: NavNode[]; siteName: string; features: readonly string[]; actions?: NavNode[] }
- `layoutLoad`: () => LayoutData

## `/stock/markdown`

- `markdownTwin`: ({ url }: { url: URL }) => Promise<Response>
- `markdownTwinEntries`: () => { path: string }[]

## `/stock/media`

- `mediaFile`: RequestHandler

## `/stock/params`

- `paramMatchers`: { readonly md: StandardSchemaV1<any, string> }

## `/stock/preview`

- `PreviewPageData`: ConceptEntryData<string, Record<string, unknown>> & { preview: { state: "draft" | "published"; expiresAt: string; published: { permalink: string } | null } } & { references: Record<string, EntryRef | EntryRef[]>; home?: HomeData }
- `previewPageLoad`: (event: CairnEvent) => Promise<PreviewPageData>

## `/stock/public-routes`

- `publicRoutesConfig`: PublicRoutesConfig<UntypedSiteResolver>

## `/stock/render`

- `headRow`: (title: ElementContent[], icon?: Element, level?: number) => Element
- `makeIconRenderer`: (icons: IconSet) => (name: string, role?: string) => Element
- `proseTypography`: Pluggable[]

## `/stock/robots`

- `robotsTxt`: () => Response

## `/stock/site`

- `aiPosture`: AiPosture | undefined
- `config`: SiteConfig
- `features`: readonly string[]
- `hasHomePage`: (resolver: UntypedSiteResolver) => boolean
- `hasIslands`: boolean
- `media`: MediaConfig | undefined
- `render`: SiteRender
- `runtime`: CairnRuntime
- `site`: UntypedSiteResolver
- `siteMeta`: SiteMeta
- `SiteMeta`: { title: string; description: string; origin: string }

## `/stock/sitemap`

- `sitemapXml`: () => Response

## `/stock/theme-toggle`

- `applyTheme`: <T extends string>(config: ThemeToggleConfig<T>, theme: T) => void
- `ColorMode`: "light" | "dark"
- `colorModeToggle`: ThemeToggleConfig<ColorMode>
- `resolveTheme`: <T extends string>(config: ThemeToggleConfig<T>) => T
- `ThemeToggleConfig`: { light: T; dark: T; cookieName: string }
- `toggleTheme`: <T extends string>(config: ThemeToggleConfig<T>, current: T) => T
- `toggleThemeWithTransition`: <T extends string>(config: ThemeToggleConfig<T>, current: T) => T

## `/sveltekit`

- `AdminActionAudit`: { action: string; entity: string; entityId?: string | number; detail?: string }
- `AdminActionAuditRecord`: AdminActionAudit & { actor: string }
- `AdminActionAuditSink`: (record: AdminActionAuditRecord) => void
- `AdminActionContext`: { editor: Editor; audit: (record: AdminActionAudit) => void }
- `AdminData`: { view: "login"; page: LoginData } | { view: "confirm"; page: ConfirmData } | { view: "list"; page: ListData } | { view: "edit"; page: EditData } | { view: "history"; page: HistoryData } | { view: "editors"; page: EditorsData } | { view: "nav"; page: NavData } | { view: "media"; page: MediaLibraryData } | { view: "settings"; page: SettingsData } | { view: "vocabulary"; page: VocabularyData } | { view: "help"; page: HelpData } | { view: "welcome"; page: WelcomeData }
- `AdminShellData`: { public: true; siteName: string; theme: "cairn-admin" | "cairn-admin-dark" } | { public: false; siteName: string; user: { displayName: string; email: string; role: string; capability: Capability }; concepts: NavConcept[]; nav: ResolvedNavLayout; pathname: string; theme: "cairn-admin" | "cairn-admin-dark"; collapsedNav: string[] | null; csrf: string; pendingEntries: Promise<{ concept: string; id: string; title: string }[] | null>; contentEphemeral?: true; attention: Record<string, { count: number; label: string }> }
- `AttentionItem`: { href: string; count: number; label?: string }
- `AuthGuardConfig`: { runtime: { roles?: RolesDeclaration; access?: AccessMap }; identity?: IdentityResolver }
- `AuthRoutesConfig`: { runtime: CairnRuntime; rateLimit?: ((env: Readonly<Record<string, unknown>>) => RateLimitLike | undefined) }
- `CairnAdminConfig`: { runtime: CairnRuntime; auth?: Pick<AuthRoutesConfig, "rateLimit">; tidyClient?: ((opts: { apiKey: string }) => TidyClient); attention?: ((ctx: { editor: Editor; event: CairnEvent }) => AttentionItem[] | Promise<AttentionItem[]>) }
- `CairnAdminRoutes`: { load: (event: CairnEvent) => Promise<AdminData>; shellLoad: (event: CairnEvent) => Promise<{ shell: AdminShellData }>; actions: { request: (event: CairnEvent) => Promise<LoginRequestOutcome | ActionFailure<{ error: string }>>; confirm: (event: CairnEvent) => Promise<ActionFailure<{ error: string }>>; logout: (event: CairnEvent) => Promise<ActionFailure<{ error: string }>>; create: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; save: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; settingsSave: (event: CairnEvent) => Promise<ActionFailure<SettingsSaveFailure> | ActionFailure<{ error: string }>>; vocabularySave: (event: CairnEvent) => Promise<ActionFailure<VocabularySaveFailure> | ActionFailure<{ error: string }>>; upload: (event: CairnEvent) => Promise<ActionFailure<MediaUploadFailure> | UploadResult | ActionFailure<{ error: string }>>; publish: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; discard: (event: CairnEvent) => Promise<ActionFailure<{ error: string }>>; rename: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; previewMint: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | { url: string; expiresAt: number } | ActionFailure<{ error: string }>>; previewRevoke: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | { count: number } | ActionFailure<{ error: string }>>; revert: (event: CairnEvent) => Promise<ActionFailure<RevertOutcome> | ActionFailure<{ error: string }>>; dictionaryAdd: (event: CairnEvent) => Promise<ActionFailure<DictionaryAddFailure> | DictionaryAddResult | ActionFailure<{ error: string }>>; tidy: (event: CairnEvent) => Promise<ActionFailure<TidyFailure> | TidyResult | ActionFailure<{ error: string }>>; delete: (event: CairnEvent) => Promise<ActionFailure<ContentFormFailure> | ActionFailure<{ error: string }>>; mediaUpload: (event: CairnEvent) => Promise<ActionFailure<MediaUploadFailure> | UploadResult | ActionFailure<{ error: string }>>; mediaLibraryUpload: (event: CairnEvent) => Promise<ActionFailure<MediaUploadFailure> | UploadResult | ActionFailure<{ error: string }>>; publishAll: (event: CairnEvent) => Promise<ActionFailure<{ error: string }>>; editorAdd: (event: CairnEvent) => Promise<{ ok: true } | ActionFailure<EditorActionFailure> | ActionFailure<{ error: string }>>; editorRemove: (event: CairnEvent) => Promise<ActionFailure<EditorActionFailure> | { ok: true } | ActionFailure<{ error: string }>>; editorSetRole: (event: CairnEvent) => Promise<ActionFailure<EditorActionFailure> | { ok: true } | ActionFailure<{ error: string }>> } }
- `CairnEvent`: { url: URL; request: Request; params: { [x: string]: string }; route: { id: string | null }; cookies: CookieJar; setHeaders: (headers: Record<string, string>) => void; locals: { cairnEditor?: Editor | null; cairnBackend?: Backend; cairnAuditSink?: AdminActionAuditSink; cairnAccess?: AccessMap; cairnIdentity?: { label: string; logoutUrl: string } } }
- `CairnMediaBindings`: { MEDIA_BUCKET: { get(key: string): Promise<unknown>; head(key: string): Promise<unknown>; put(key: string, value: ArrayBuffer): Promise<unknown>; delete(keys: string | string[]): Promise<void> } }
- `CairnPlatformBindings`: { AUTH_DB: D1Database; EMAIL: EmailSender; PUBLIC_ORIGIN: string; GITHUB_APP_PRIVATE_KEY_B64: string; ANTHROPIC_API_KEY?: string }
- `ContentFormFailure`: { error: string; brokenLinks?: string[]; body?: string; frontmatter?: Record<string, unknown>; inboundLinks?: EntryRef[]; inboundKind?: "link" | "include"; id?: string; hash?: string; usage?: UsageEntry[]; foundIn?: number; field?: string }
- `CookieJar`: { get: (name: string) => string | undefined; set: (name: string, value: string, opts: CookieSetOptions) => void; delete: (name: string, opts: { path: string; secure?: boolean }) => void }
- `CookieSetOptions`: { path: string; httpOnly?: boolean; secure?: boolean; sameSite?: "none" | "lax" | "strict"; maxAge?: number }
- `createAuthGuard`: (config: AuthGuardConfig) => Handle
- `createCairnAdmin`: (config: CairnAdminConfig) => CairnAdminRoutes
- `createD1AuditSink`: (db: D1Database, waitUntil: ((promise: Promise<unknown>) => void) | undefined) => AdminActionAuditSink
- `createMediaRoute`: (config: MediaRouteConfig) => RequestHandler
- `createSectionAction`: { <Env, Db>(config: SectionActionConfig<Env, Db>): SectionAction<Env, Db>; <Env = unknown>(config: Omit<SectionActionConfig<Env, unknown>, "resolveDb"> & { resolveDb?: undefined }): PlainSectionAction }
- `EditData`: { conceptId: string; id: string; label: string; singular: string; fields: NamedField[]; frontmatter: { [x: string]: unknown }; body: string; title: string; isNew: boolean; flash: "published" | "saved" | "renamed" | "discarded" | null; slug: string; address: string | null; linkTargets: LinkTarget[]; fragmentTargets: FragmentTarget[] | null; routable: boolean; mediaTargets: { [x: string]: { slug: string; ext: string; contentType: string } }; mediaLibrary: { [x: string]: MediaLibraryEntry }; inboundLinks: EntryRef[]; pending: boolean; published: boolean; publishActions: PublishActionLink[]; preview: ResolvedPreview | null; siteDictionary: string[]; tidy: { enabled: boolean; model: string; conventions: TidyConventions }; advisories: AdvisoryNotice[]; orphanTags: string[] }
- `EngineScreenId`: "help" | "settings" | "media" | "vocabulary" | "nav" | "editors" | (string & {})
- `HealthData`: { ok: boolean; checks: { githubAppSigning: { ok: boolean; detail?: string; fingerprint?: string }; githubAppToken?: { ok: boolean; detail?: string } } }
- `HelpData`: { gettingStarted: GettingStarted; reference: MarkdownReferenceRow[]; supportContact?: string }
- `HistoryData`: { entries: HistoryEntry[]; draft: { editor: string; lastSavedAt: string } | null; truncated: boolean; head: string | null }
- `IdentityFailure`: { ok: false; reason: string }
- `IdentityResolver`: { resolve: (event: CairnEvent) => Promise<ResolvedIdentity | IdentityFailure>; logoutUrl: string; label?: string }
- `ListData`: { conceptId: string; label: string; singular: string; dated: boolean; routable: boolean; entries: EntrySummary[]; error: string | null; formError: string | null; publishedAll: number | null }
- `loadHealth`: (event: CairnEvent, { runtime }: { runtime: CairnRuntime }) => Promise<HealthData>
- `loadPreview`: <S extends SiteResolver>(event: CairnEvent, { runtime, publicRoutes }: { runtime: CairnRuntime; publicRoutes: PublicRoutesConfig<S> }) => Promise<PreviewData<S>>
- `LoginRequestOutcome`: { outcome: "sent" } | { outcome: "send-error" } | { outcome: "throttled" }
- `MediaLibraryData`: { assets: MediaLibraryEntry[]; usage: { [x: string]: MediaUsageInfo }; error: string | null; flash: "deleted" | "updated" | "replaced" | "altPropagated" | "bulkDeleted" | "orphansPurged" | "uploaded" | null }
- `MediaRouteConfig`: { runtime: CairnRuntime }
- `NavData`: { menu: { name: string; label: string; maxDepth: number }; tree: NavNode[]; pages: NavPageOption[]; version: string; saved: boolean }
- `NavIcon`: "anchor" | "banknote" | "bell" | "calendar" | "clipboard-list" | "file-pen" | "files" | "graduation-cap" | "image" | "inbox" | "key-round" | "life-buoy" | "list" | "list-ordered" | "mail" | "megaphone" | "menu" | "package" | "puzzle" | "send" | "settings" | "shield-check" | "table" | "tags" | "users" | "users-round" | "wrench"
- `NavLayout`: (NavLayoutEntry | NavLayoutEngineRef | NavLayoutSection)[]
- `NavLayoutEngineRef`: { screen: "help" | "settings" | "media" | "vocabulary" | "nav" | "editors" | (string & {}); label?: string; hidden?: boolean; icon?: "anchor" | "banknote" | "bell" | "calendar" | "clipboard-list" | "file-pen" | "files" | "graduation-cap" | "image" | "inbox" | "key-round" | "life-buoy" | "list" | "list-ordered" | "mail" | "megaphone" | "menu" | "package" | "puzzle" | "send" | "settings" | "shield-check" | "table" | "tags" | "users" | "users-round" | "wrench" }
- `NavLayoutEntry`: { label: string; icon: "anchor" | "banknote" | "bell" | "calendar" | "clipboard-list" | "file-pen" | "files" | "graduation-cap" | "image" | "inbox" | "key-round" | "life-buoy" | "list" | "list-ordered" | "mail" | "megaphone" | "menu" | "package" | "puzzle" | "send" | "settings" | "shield-check" | "table" | "tags" | "users" | "users-round" | "wrench"; href: string }
- `NavLayoutSection`: { label: string; children: (NavLayoutEntry | NavLayoutEngineRef)[]; collapsed?: boolean }
- `NO_PENDING_REQUEST_ERROR`: "no-pending-request"
- `PlainSectionAction`: <T>(handler: (args: { event: CairnEvent; form: FormData; ctx: Omit<SectionActionContext<unknown>, "db"> }) => Promise<T>, opts: SectionActionOptions) => (event: CairnEvent) => Promise<T | ActionFailure<{ error: string }>>
- `PreviewData`: EntryData<S> & { preview: { state: "draft" | "published"; expiresAt: string; published: { permalink: string } | null } }
- `PublishActionEntry`: { label: string; href: string; concepts?: string[] }
- `requireAccess`: (event: CairnEvent, target?: string) => Editor
- `requireOwner`: (event: CairnEvent) => Editor
- `requireSession`: (event: CairnEvent) => Editor
- `ResolvedEngineNavEntry`: { screen: "help" | "settings" | "media" | "vocabulary" | "nav" | "editors" | (string & {}); label: string; href: string; dated?: boolean; iconName?: "anchor" | "banknote" | "bell" | "calendar" | "clipboard-list" | "file-pen" | "files" | "graduation-cap" | "image" | "inbox" | "key-round" | "life-buoy" | "list" | "list-ordered" | "mail" | "megaphone" | "menu" | "package" | "puzzle" | "send" | "settings" | "shield-check" | "table" | "tags" | "users" | "users-round" | "wrench" }
- `ResolvedIdentity`: { ok: true; email: string; displayName?: string }
- `ResolvedLayoutChild`: ResolvedNavEntry | ResolvedEngineNavEntry
- `ResolvedLayoutNode`: ResolvedLayoutChild | ResolvedLayoutSection
- `ResolvedLayoutSection`: { label: string; children: ResolvedLayoutChild[]; collapsed?: boolean }
- `ResolvedNavEntry`: { label: string; iconName: "anchor" | "banknote" | "bell" | "calendar" | "clipboard-list" | "file-pen" | "files" | "graduation-cap" | "image" | "inbox" | "key-round" | "life-buoy" | "list" | "list-ordered" | "mail" | "megaphone" | "menu" | "package" | "puzzle" | "send" | "settings" | "shield-check" | "table" | "tags" | "users" | "users-round" | "wrench"; href: string }
- `ResolvedNavLayout`: { items: ResolvedLayoutNode[]; fallback: ResolvedLayoutChild[] }
- `RevertOutcome`: { outcome: "draft-exists"; draftEditor: string; draftLastSavedAt: string } | { outcome: "ref-unknown" } | { outcome: "history-stale" }
- `SectionAction`: <T>(handler: (args: { event: CairnEvent; form: FormData; ctx: SectionActionContext<Db> }) => Promise<T>, opts: SectionActionOptions) => (event: CairnEvent) => Promise<T | ActionFailure<{ error: string }>>
- `SectionActionAudit`: { action?: string; entity?: string; entityId?: string | number; detail?: string }
- `SectionActionConfig`: { resolveDb: (env: Env | undefined) => Db | undefined; rateLimit?: { resolve: (env: Env | undefined) => RateLimitLike | undefined; key: (ctx: AdminActionContext) => string; message?: string } }
- `SectionActionContext`: Omit<AdminActionContext, "audit"> & { audit: (record: SectionActionAudit) => void; db: NonNullable<Db> }
- `SectionActionOptions`: { action: string; entity: string; target?: string; ownerOnly?: boolean; deniedMessage?: string }
- `SettingsData`: { enabled: boolean; tidyEnabled: boolean; keyConfigured: boolean; keyStatus: TidyKeyProbeResult | "missing"; model: string; modelLabel: string; conventions: TidyConventions; version: string; saved: boolean }
- `TidyClient`: { tidy: (request: { model: string; system: string; text: string; effort?: TidyEffort }, options?: { signal?: AbortSignal }) => Promise<{ corrected: string; refused: boolean; tokens: { input: number; output: number } }>; models?: { list(params?: { limit?: number }, options?: { signal?: AbortSignal }): Promise<unknown> } }
- `TidyEffort`: "low" | "medium" | "high" | "xhigh" | "max"
- `VocabularyData`: { vocabulary: VocabularyEntry[]; usage: { [x: string]: number }; unlisted: { value: string; count: number }[]; version: string; saved: boolean }
- `WelcomeData`: { displayName: string; siteName: string }

## `/themes/pennant/admin-link`

- `isAdminHref`: (href: string) => boolean

## `/themes/pennant/Archive.svelte`

- `default`: Component<Props, {}, "">

## `/themes/pennant/ArticleView.svelte`

- `default`: Component<Props, {}, "">

## `/themes/pennant/crest`

- `crestInitials`: (siteName: string) => string

## `/themes/pennant/Crest.svelte`

- `default`: Component<Props, {}, "">

## `/themes/pennant/directives/islands/Banner.svelte`

- `default`: Component<Props, {}, "">

## `/themes/pennant/directives/islands/registry`

- `siteIslands`: { [x: string]: Component<Record<string, unknown>, {}, string> }

## `/themes/pennant/directives/renderers`

- `renderers`: { callout?: DirectiveRenderer; alert?: DirectiveRenderer; icon?: DirectiveRenderer; video?: DirectiveRenderer; "pull-quote"?: DirectiveRenderer; cta?: DirectiveRenderer; "micro-cta"?: DirectiveRenderer; faq?: DirectiveRenderer; banner?: DirectiveRenderer; cards?: DirectiveRenderer }

## `/themes/pennant/EntryRow.svelte`

- `default`: Component<Props, {}, "">

## `/themes/pennant/Error.svelte`

- `default`: Component<Props, {}, "">

## `/themes/pennant/hero`

- `heroOf`: (data: HeroSource) => { url: string; alt: string } | undefined
- `HeroSource`: { heroImage?: { url: string; alt: string }; entry: { frontmatter: object } }

## `/themes/pennant/home-split`

- `HomeSplit`: { banner: string; rest: string }
- `splitHomeBanner`: (before: string) => HomeSplit

## `/themes/pennant/Home.svelte`

- `default`: Component<Props, {}, "">

## `/themes/pennant/icons`

- `icons`: { [x: string]: string }

## `/themes/pennant/Layout.svelte`

- `default`: Component<Props, {}, "">

## `/themes/pennant/SiteFooter.svelte`

- `default`: Component<Record<string, never>, {}, "">

## `/themes/pennant/SiteHeader.svelte`

- `default`: Component<Record<string, never>, {}, "">

## `/themes/survey/admin-link`

- `isAdminHref`: (href: string) => boolean

## `/themes/survey/Archive.svelte`

- `default`: Component<Props, {}, "">

## `/themes/survey/ArchiveIndex.svelte`

- `default`: Component<Props, {}, "tag">

## `/themes/survey/ArticleView.svelte`

- `default`: Component<Props, {}, "">

## `/themes/survey/date`

- `formatLongDate`: (iso: string) => string

## `/themes/survey/directives/islands/Banner.svelte`

- `default`: Component<Props, {}, "">

## `/themes/survey/directives/islands/registry`

- `siteIslands`: { [x: string]: Component<Record<string, unknown>, {}, string> }

## `/themes/survey/directives/renderers`

- `renderers`: { callout?: DirectiveRenderer; alert?: DirectiveRenderer; icon?: DirectiveRenderer; video?: DirectiveRenderer; "pull-quote"?: DirectiveRenderer; cta?: DirectiveRenderer; "micro-cta"?: DirectiveRenderer; faq?: DirectiveRenderer; banner?: DirectiveRenderer; cards?: DirectiveRenderer }

## `/themes/survey/EntryRow.svelte`

- `default`: Component<Props, {}, "">

## `/themes/survey/Error.svelte`

- `default`: Component<Props, {}, "">

## `/themes/survey/Home.svelte`

- `default`: Component<Props, {}, "">

## `/themes/survey/icons`

- `icons`: { [x: string]: string }

## `/themes/survey/Layout.svelte`

- `default`: Component<Props, {}, "">

## `/themes/survey/SiteFooter.svelte`

- `default`: Component<Record<string, never>, {}, "">

## `/themes/survey/SiteHeader.svelte`

- `default`: Component<Record<string, never>, {}, "">

## `/themes/waymark/admin-link`

- `isAdminHref`: (href: string) => boolean

## `/themes/waymark/Archive.svelte`

- `default`: Component<Props, {}, "">

## `/themes/waymark/ArticleView.svelte`

- `default`: Component<Props, {}, "">

## `/themes/waymark/directives/islands/Banner.svelte`

- `default`: Component<Props, {}, "">

## `/themes/waymark/directives/islands/registry`

- `siteIslands`: { [x: string]: Component<Record<string, unknown>, {}, string> }

## `/themes/waymark/directives/renderers`

- `renderers`: { callout?: DirectiveRenderer; alert?: DirectiveRenderer; icon?: DirectiveRenderer; video?: DirectiveRenderer; "pull-quote"?: DirectiveRenderer; cta?: DirectiveRenderer; "micro-cta"?: DirectiveRenderer; faq?: DirectiveRenderer; banner?: DirectiveRenderer; cards?: DirectiveRenderer }

## `/themes/waymark/EntryRow.svelte`

- `default`: Component<Props, {}, "">

## `/themes/waymark/Error.svelte`

- `default`: Component<Props, {}, "">

## `/themes/waymark/Home.svelte`

- `default`: Component<Props, {}, "">

## `/themes/waymark/icons`

- `icons`: { [x: string]: string }

## `/themes/waymark/Layout.svelte`

- `default`: Component<Props, {}, "">

## `/themes/waymark/SiteFooter.svelte`

- `default`: Component<Record<string, never>, {}, "">

## `/themes/waymark/SiteHeader.svelte`

- `default`: Component<Record<string, never>, {}, "">

## `/vite`

- `cairnManifest`: (opts: CairnManifestOptions) => Plugin<any>
- `CairnManifestOptions`: { configModule: string }


// The compile-only proof that a site's Worker `Env` carries every binding cairn requires. The `Env`
// below is inferred from the showcase's cloudflare.config.ts with cf's own `InferEnv`, the type a
// site's generated .cloudflare/types/index.d.ts declares, so no generated file has to exist first.
// `npm run check` compiles this file in a site-shaped program (./tsconfig.json), so a binding the
// bindings types require and the showcase's config lacks fails the check here. Nothing in this file
// runs.
import type { InferEnv, UnwrapConfig } from 'cf/config';
import type { CairnPlatformBindings, CairnMediaBindings } from '../../lib/sveltekit/platform-bindings.js';

type ShowcaseConfig = UnwrapConfig<typeof import('../../../examples/showcase/cloudflare.config.ts').default>;
type Env = InferEnv<UnwrapConfig<ShowcaseConfig['worker']>>;

({}) as Env satisfies CairnPlatformBindings & CairnMediaBindings;

<!--
  @component
  Draws one glyph from a site's icon set. A site supplies each glyph as the path data of a 256-unit
  viewBox, filled with the surrounding text color. The caller sizes it with a `size-N` class on the
  scale, which `icon-scale.test.ts` reads on every tag named `*Icon`.
-->
<script lang="ts">
  type Props = {
    /** The glyph's path data, from the site's icon set. */
    path: string;
    /** Classes for the svg, which carry its `size-N`. */
    class?: string;
  };

  let { path, class: className = '' }: Props = $props();
</script>

<svg class="cairn-glyph {className}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d={path} /></svg>

<style>
  /* cairn-glyph is the public render pipeline's class (src/lib/render/glyph.ts): the admin
     preview reuses the exact class the embed-card glyph ships with on a public page, deliberately
     outside the admin sheet since public render output stays design-agnostic. The glyph's fill
     rides currentColor from the surrounding markup. The rule carries only an inert custom
     property, never read anywhere, since an empty ruleset fails svelte-check's lint. */
  .cairn-glyph {
    --cairn-naming-hook: true;
  }
</style>

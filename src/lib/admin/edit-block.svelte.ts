// cairn-cms: the edit screen's caret reports and the Edit-block control, out of EditPage.svelte.

import { hasSchema } from './ComponentInsertDialog.svelte';
import type ComponentInsertDialog from './ComponentInsertDialog.svelte';
import { arbitrateChecked } from './spellcheck.js';
import { parseComponent, componentRoundTripSafety } from '../render/component-grammar.js';
import type { FigureAtImage } from './markdown-format.js';
import type { BlockDef, BlockRegistry } from '../render/registry.js';

/** The directive container at the editor caret, as `MarkdownEditor` reports it. */
export type CaretComponent = { name: string | null; markdown: string; from: number; to: number };

/** The insert dialog's edit entry point, which the Edit-block control opens. */
type ComponentEditor = Pick<ComponentInsertDialog, 'editComponent'>;

/**
 * The block at the caret, as the round-trip check left it. `none` covers no block and a block
 * with no form, `unsafe` a block the check refused, and `ok` carries the def, range, and markdown
 * from one caret snapshot, so editBlock never pairs a newer markdown with an older range.
 */
type BlockCheck =
  | { kind: 'none' }
  | { kind: 'unsafe' }
  | { kind: 'ok'; def: BlockDef; range: { from: number; to: number }; markdown: string };

/** The host-supplied reads `createBlockEdit` needs, each a getter. */
export interface BlockEditParams {
  /** The site's block registry, which names the blocks a form can edit. */
  getRegistry: () => BlockRegistry | undefined;
  /** Whether the insert controls are disabled (Preview, a tidy review, or a request in flight). */
  getInsertDisabled: () => boolean;
  /** The mounted insert dialog, or null before it mounts. */
  getInsertDialog: () => ComponentEditor | null;
}

/**
 * Owns what sits at the editor caret and whether the block there can open in its form. The host
 * writes `caretComponent` and `mediaAtCaret` from `MarkdownEditor`'s caret reports, and the
 * figure editor reads the media image through `mediaAtCaret`. A block is editable when the
 * registry gives it a schema and its round-trip check passed for the current caret. The factory
 * registers an effect, so call it during component init.
 */
export function createBlockEdit(params: BlockEditParams) {
  let caretComponent = $state<CaretComponent | null>(null);
  let mediaAtCaret = $state<FigureAtImage | null>(null);
  let check = $state<BlockCheck>({ kind: 'none' });
  const editable = $derived(check.kind === 'ok' ? check : null);

  /** The def a form can edit: a registered block with a schema, the insert catalog's own test. */
  function editableDef(name: string | null): BlockDef | undefined {
    if (!name) return undefined;
    const def = params.getRegistry()?.get(name);
    return def && hasSchema(def) ? def : undefined;
  }

  // The round-trip check is async, and a slow check can resolve after the caret moved on. The
  // arbiter keeps the latest run, but it only bumps when the effect reruns, which Svelte schedules
  // later. The live caretComponent read covers that gap. A check that did not pass for the current
  // caret never enables edit.
  const editableArbiter = arbitrateChecked();
  $effect(() => {
    const current = caretComponent;
    const def = editableDef(current?.name ?? null);
    if (!current || !def) {
      check = { kind: 'none' };
      return;
    }
    const run = editableArbiter.next();
    const settle = (result: { safe: boolean } | null) => {
      if (!editableArbiter.accept(run) || caretComponent !== current) return;
      if (!result) check = { kind: 'none' };
      else if (!result.safe) check = { kind: 'unsafe' };
      else check = { kind: 'ok', def, range: { from: current.from, to: current.to }, markdown: current.markdown };
    };
    // A throw during the check never leaves a stale block enabled.
    void componentRoundTripSafety(current.markdown, def)
      .then(settle)
      .catch(() => settle(null));
    return () => {
      editableArbiter.next();
    };
  });

  // The control's accessible name stays "Edit block", and this text rides in its tooltip. The
  // Write pane stays mounted under Preview, so `editable` survives the tab switch, and the reason
  // must not promise an action Preview made inert. An unsafe block stays unsafe in either pane.
  const editBlockReason = $derived(
    editable
      ? params.getInsertDisabled()
        ? 'Switch to Write to edit this block'
        : 'Edit the block at the cursor'
      : check.kind === 'unsafe'
        ? 'This block can’t be edited in the form. Edit it as markdown.'
        : params.getInsertDisabled()
          ? 'Switch to Write and place the cursor in an editable block to edit it'
          : 'Place the cursor in an editable block to edit it',
  );
  // The control stays focusable under aria-disabled, so its reason reaches assistive technology,
  // and editBlock makes the dead click inert.
  const editBlockUnavailable = $derived(params.getInsertDisabled() || !editable);

  return {
    /** The directive container at the caret, or null outside one. */
    get caretComponent() {
      return caretComponent;
    },
    set caretComponent(next: CaretComponent | null) {
      caretComponent = next;
    },
    /** The media image at the caret, or null off one. */
    get mediaAtCaret() {
      return mediaAtCaret;
    },
    set mediaAtCaret(next: FigureAtImage | null) {
      mediaAtCaret = next;
    },
    /** The Edit-block control's tooltip text. */
    get editBlockReason() {
      return editBlockReason;
    },
    /** Whether the Edit-block control is inert. */
    get editBlockUnavailable() {
      return editBlockUnavailable;
    },
    /** Parse the block at the caret into form values and open the insert dialog over its range. */
    async editBlock() {
      const target = editable;
      if (params.getInsertDisabled() || !target) return;
      const values = await parseComponent(target.markdown, target.def);
      params.getInsertDialog()?.editComponent(target.def, values, target.range);
    },
  };
}

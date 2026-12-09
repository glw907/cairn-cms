<!--
@component
The schema-driven fill form for one component, the left column of the configure step. It holds the
working ComponentValues, seeded from previewValues(def) (the emptyValues base with any declared
preview sample overlaid), and renders attribute fields and the title/body and other slots. Required
fields carry an asterisk and aria-required, and Insert disables while any required field is empty.
Submit serializes and validates through buildComponentInsert and calls onInsert with the markdown.
A polite status region, mounted empty, reads each "is required" message as it appears. A refused
submit announces one alert above Insert that names the refused fields; a field's own message is
only its description.
This is not a nested HTML form; Insert calls a callback. The dialog owns the header (the Insert >
group breadcrumb and the Back control) and, in the two-pane case, the preview pane; this component
binds out its live `values` so the dialog can render that preview.
-->
<script module lang="ts">
  import type { BlockDef, ComponentValues } from '../render/registry.js';

  /** True when a slot's value is a non-empty string, or a repeatable list with a non-empty item. */
  function slotValueFilled(v: unknown): boolean {
    return Array.isArray(v) ? v.some((i) => i !== '') : typeof v === 'string' && v !== '';
  }

  /**
   * The labels of the required attributes and slots that `values` leaves empty, in schema order.
   * A boolean attribute is always met, since its false is a real choice. The form disables Insert
   * while this is non-empty, and the insert dialog names the same fields in its preview callout.
   */
  export function emptyRequiredLabels(def: BlockDef, values: ComponentValues): string[] {
    const out: string[] = [];
    for (const [name, field] of Object.entries(def.attributes ?? {})) {
      if (!field.required || field.type === 'boolean') continue;
      const v = values.attributes[name];
      // A scalar attribute always carries a label; the `?? name` only satisfies the union type, whose
      // object/array members have an optional label that checkComponentAttributes already rejects.
      if (typeof v !== 'string' || v === '') out.push(field.label ?? name);
    }
    for (const slot of def.slots ?? []) {
      if (slot.required && !slotValueFilled(values.slots[slot.name])) out.push(slot.label);
    }
    return out;
  }
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { previewValues, type SlotDef } from '../render/registry.js';
  import { buildComponentInsert } from '../render/component-insert.js';
  import type { IconSet } from '../render/glyph.js';
  import type { FieldDescriptor } from '../content/fields.js';
  import IconPicker from './IconPicker.svelte';

  interface Props {
    def: BlockDef;
    icons?: IconSet;
    /** Called with the serialized markdown when the form validates. */
    onInsert: (markdown: string) => void;
    /** The live working values, bound out so a host (the dialog) can render a preview from them. */
    values?: ComponentValues;
    /** Seed the working values from these instead of the schema's preview sample. The dialog passes
     *  it in edit mode to re-open a placed component into its values; the catalog insert path
     *  leaves it unset and keeps the previewValues seed. */
    initial?: ComponentValues;
    /** The submit button's label. The dialog passes 'Update' in edit mode; the insert path keeps
     *  the default. */
    submitLabel?: string;
  }

  let {
    def,
    icons,
    onInsert,
    values = $bindable(),
    initial,
    submitLabel = 'Insert',
  }: Props = $props();
  // Scopes the hint and error ids so two mounted forms never share one.
  const uid = $props.id();

  // The form-level message for a check that throws, most often the block's validate hook. The editor
  // can't fix either, so the copy points at the developer.
  const CHECK_FAILED = "Couldn't check this block's fields. Ask your site's developer for help.";
  // The alert's line for a refusal that fields show, followed by their labels in schema order. It
  // names no action, since the button reads Insert or Update.
  const FIELDS_REFUSED = 'Check the fields that show an error:';

  // Working values, seeded once from `initial` in edit mode, otherwise from the schema and any
  // declared preview sample. $state makes the nested records deeply reactive. untrack marks the
  // seed as a deliberate one-time read, not a reactive miss. previewValues falls back to
  // emptyValues when no preview.
  let working = $state(untrack(() => initial ?? previewValues(def)));
  // Hand the host the working proxy itself, once. Every edit mutates that proxy in place, so the
  // dialog's preview reads each change through it with no mirror to keep in step. That holds only
  // while `working` is never reassigned: the host remounts the form for each pick instead.
  values = working;

  const attributes = $derived(Object.entries(def.attributes ?? {}));
  const flatSlots = $derived((def.slots ?? []).filter((s) => s.kind !== 'repeatable'));
  const repeatableSlots = $derived((def.slots ?? []).filter((s) => s.kind === 'repeatable'));

  // The live $state proxy array for a repeatable slot, so push/splice stay reactive.
  function slotItems(name: string): string[] {
    const v = working.slots[name];
    return Array.isArray(v) ? v : [];
  }

  // Stable per-item ids run parallel to each repeatable slot's value array, so the {#each} keys by
  // identity instead of index. A mid-list removal then drops the right DOM node and the focused
  // item follows the data. Ids come from a monotonic module-local counter, never Math.random or
  // Date.now. The value arrays in working.slots stay the canonical string lists serializeComponent
  // reads, so the emitted markdown is unchanged. The preview seed can fill a repeatable slot, so
  // each seeded item needs a parallel id from the start.
  let nextId = 0;
  const itemIds = $state<Record<string, number[]>>(
    untrack(() =>
      Object.fromEntries(
        (def.slots ?? [])
          .filter((s) => s.kind === 'repeatable')
          .map((s) => {
            const seeded = working.slots[s.name];
            const count = Array.isArray(seeded) ? seeded.length : 0;
            return [s.name, Array.from({ length: count }, () => nextId++)];
          }),
      ),
    ),
  );

  // previewValues and the itemIds seed both cover every repeatable slot, so this read always hits.
  function slotIds(name: string): number[] {
    return itemIds[name] ?? [];
  }

  function addItem(name: string): void {
    slotItems(name).push('');
    slotIds(name).push(nextId++);
  }

  function removeItem(name: string, index: number): void {
    slotItems(name).splice(index, 1);
    slotIds(name).splice(index, 1);
  }

  // The row label for a repeatable item: the slot's itemLabel over the item's values and index,
  // falling back to `${label} ${i + 1}` when it returns nothing. v1 repeatable items hold a single
  // string under the first item field's key, so the item record passed to itemLabel carries it.
  function rowLabel(slot: (typeof repeatableSlots)[number], value: string, index: number): string {
    const fallback = `${slot.label} ${index + 1}`;
    if (!slot.itemLabel) return fallback;
    const key = Object.keys(slot.itemFields ?? {})[0] ?? 'text';
    const derived = slot.itemLabel({ [key]: value }, index);
    return derived && derived.trim() ? derived : fallback;
  }

  // Typed accessors over the unions so explicit value targets stay sound.
  function asString(key: string): string {
    const v = working.attributes[key];
    return typeof v === 'string' ? v : '';
  }
  function asBool(key: string): boolean {
    return working.attributes[key] === true;
  }
  // The ids a control is described by: its error and its help, neither dropped when both show, or
  // undefined when neither does. Slots and attributes share the shape.
  function describedBy(name: string, help: string | undefined): string | undefined {
    const ids = [errors[name] ? `${uid}-err-${name}` : '', help ? `${uid}-hint-${name}` : ''].filter(Boolean);
    return ids.length ? ids.join(' ') : undefined;
  }
  function slotDescribedBy(slot: SlotDef): string | undefined {
    return describedBy(slot.name, slot.help);
  }

  function slotString(name: string): string {
    const v = working.slots[name];
    return typeof v === 'string' ? v : '';
  }

  // The HTML input type for the text-fallback arm. ComponentForm has no dedicated number/date arm
  // the way FieldInput does, so it folds those scalar types into the one fallback input; everything
  // else renders a plain text box.
  function inputType(type: string): string {
    switch (type) {
      case 'number':
        return 'number';
      case 'date':
        return 'date';
      case 'url':
        return 'url';
      default:
        return 'text';
    }
  }

  /**
   * Type-only exhaustiveness proof for the template's `{#if field.type === ...}` chain over an
   *  attribute below. The chain's final `{:else}` stays a runtime fallback (an icon attribute with
   *  no `icons` prop reaches it too, since that branch's extra `&& icons` guard narrows no type
   *  away), so the compiler cannot prove the chain exhaustive from the template alone; this
   *  function lists every `FieldDescriptor` arm as its case so a fourteenth arm fails
   *  `npm run check` here. multiselect, image, object, reference, and array never reach a real
   *  component attribute (`checkComponentAttributes` rejects them at `defineBlock`), but `def.attributes`
   *  is still typed over the full union, so this proof covers them too. Never called: the
   *  compile-time check is its only purpose. Deliberately unused; keep it despite looking like
   *  dead code.
   */
  function assertComponentFormArmsExhaustive(kind: FieldDescriptor['type']): void {
    switch (kind) {
      case 'boolean':
      case 'select':
      case 'icon':
      case 'text':
      case 'textarea':
      case 'number':
      case 'url':
      case 'date':
      case 'multiselect':
      case 'image':
      case 'object':
      case 'reference':
      case 'array':
        return;
      default:
        kind satisfies never;
    }
  }

  // The incomplete state and the required-empty errors read the one slot rule the module script
  // holds, so the two never disagree about a field.
  function slotFilled(name: string): boolean {
    return slotValueFilled(working.slots[name]);
  }

  // True while a required field is empty. It disables Insert.
  const incompleteState = $derived(emptyRequiredLabels(def, working).length > 0);

  // Field-keyed validation errors from the last submit (pattern, validate, select-domain), keyed by
  // attribute key or slot name.
  let submitErrors = $state<Record<string, string>>({});

  // Fields the editor has touched, so a required-empty error shows after interaction rather than on
  // a fresh open. Keyed by attribute key or slot name.
  let touched = $state<Record<string, boolean>>({});
  function markTouched(key: string): void {
    touched[key] = true;
  }

  // The visible field errors. Only the required-empty message ("{label} is required.") shows live,
  // for a touched-and-empty required field; pattern and validate errors surface on submit. Both are
  // merged here, the submit errors last so a pattern or validate message wins. Insert stays disabled
  // while incompleteState holds, so a required-empty field never serializes; this surfaces the why
  // next to the field meanwhile.
  const requiredErrors = $derived.by(() => {
    const out: Record<string, string> = {};
    for (const [name, field] of attributes) {
      if (field.required && field.type !== 'boolean' && touched[name] && asString(name) === '') {
        out[name] = `${field.label} is required.`;
      }
    }
    for (const slot of def.slots ?? []) {
      if (!slot.required) continue;
      if (touched[slot.name] && !slotFilled(slot.name)) out[slot.name] = `${slot.label} is required.`;
    }
    return out;
  });
  const errors = $derived({ ...requiredErrors, ...submitErrors });

  // The required messages a field shows now, for the status region. Insert is disabled while any
  // shows, so no alert covers them. A submit error on the same field shows instead and is left out.
  // Kept as [key, message] pairs, so two fields that share a label never share an each key.
  const requiredAnnounced = $derived(Object.entries(requiredErrors).filter(([key]) => !(key in submitErrors)));

  // The label of each attribute and slot in schema order, keyed as a field-keyed error is.
  const fieldLabels = $derived(
    new Map<string, string>([
      ...attributes.map(([name, field]): [string, string] => [name, field.label ?? name]),
      ...(def.slots ?? []).map((s): [string, string] => [s.name, s.label]),
    ]),
  );

  // The form container. Once it is bound, focus its first focusable control so the editor types
  // straight into the form. The effect tracks formEl so it runs when the node lands; the focus call
  // is untracked so a later value change does not steal focus back to the first field.
  let formEl = $state<HTMLElement | null>(null);
  $effect(() => {
    if (!formEl) return;
    untrack(() => formEl!.querySelector<HTMLElement>('input, select, textarea')?.focus());
  });

  // The form-level messages from the last submit: a thrown validate hook, the pointer to refused
  // fields, and any error keyed to no declared attribute or slot, which no field can show.
  let formErrors = $state<string[]>([]);

  // True while a submit awaits its check, so a second click neither inserts twice nor lets a slower
  // result overwrite a newer one.
  let pending = $state(false);

  // The form-level alert. A failed submit focuses it, the sign-in pages' pattern, so a keyboard or
  // screen-reader user hears the message even when it repeats the last one word for word.
  let alertEl = $state<HTMLElement | null>(null);

  // Serialize and validate through the pure helper. Each submit first clears the last messages,
  // so a repeated failure re-mounts its alert and is announced again. On success emit the markdown.
  // On failure keep each field-keyed error on its field and lift any other key to the form-level
  // message, which also points at the refused fields. A throw, from the block's validate hook or
  // anywhere in the check, shows one form-level message and no field errors, since none of them
  // describe the values.
  async function submit() {
    if (pending) return;
    pending = true;
    submitErrors = {};
    formErrors = [];
    try {
      const result = await buildComponentInsert(def, working);
      if (result.ok) {
        onInsert(result.markdown);
      } else {
        submitErrors = Object.fromEntries(Object.entries(result.errors).filter(([key]) => fieldLabels.has(key)));
        const unplaced = Object.entries(result.errors)
          .filter(([key]) => !fieldLabels.has(key))
          .map(([, message]) => message);
        const refused = [...fieldLabels].filter(([key]) => key in submitErrors).map(([, label]) => label);
        formErrors = refused.length ? [`${FIELDS_REFUSED} ${refused.join(', ')}.`, ...unplaced] : unplaced;
      }
    } catch {
      formErrors = [CHECK_FAILED];
    } finally {
      pending = false;
    }
    if (formErrors.length) {
      await tick();
      alertEl?.focus();
    }
  }
</script>

<div class="flex flex-col gap-3" bind:this={formEl}>
  {#each attributes as [name, field] (name)}
    {#if field.type === 'boolean'}
      <label class="label cursor-pointer justify-start gap-2">
        <input
          class="checkbox checkbox-sm"
          type="checkbox"
          aria-invalid={Boolean(errors[name])}
          aria-describedby={describedBy(name, field.help)}
          checked={asBool(name)}
          onchange={(e) => (working.attributes[name] = e.currentTarget.checked)}
        />
        <span class="type-body">{field.label}</span>
      </label>
    {:else if field.type === 'select'}
      <label class="flex flex-col gap-label">
        <span class="type-body font-medium">{field.label}{#if field.required}<span data-testid="cairn-pk-req" class="text-error" aria-hidden="true">*</span>{/if}</span>
        <select
          class="select"
          aria-required={field.required ? 'true' : undefined}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={describedBy(name, field.help)}
          value={asString(name)}
          onchange={(e) => {
            working.attributes[name] = e.currentTarget.value;
            markTouched(name);
          }}
          onblur={() => markTouched(name)}
        >
          {#if !field.required}<option value="">—</option>{/if}
          {#each field.options ?? [] as opt (opt)}<option value={opt}>{opt}</option>{/each}
        </select>
      </label>
    {:else if field.type === 'icon' && icons}
      <div class="flex flex-col gap-1">
        <span class="type-body font-medium">{field.label}{#if field.required}<span data-testid="cairn-pk-req" class="text-error" aria-hidden="true">*</span>{/if}</span>
        <IconPicker
          {icons}
          label={field.label}
          value={asString(name)}
          required={field.required ?? false}
          invalid={Boolean(errors[name])}
          describedby={describedBy(name, field.help)}
          onChange={(glyph) => (working.attributes[name] = glyph)}
        />
      </div>
    {:else}
      <label class="flex flex-col gap-label">
        <span class="type-body font-medium">{field.label}{#if field.required}<span data-testid="cairn-pk-req" class="text-error" aria-hidden="true">*</span>{/if}</span>
        <input
          class="input"
          type={inputType(field.type)}
          aria-required={field.required ? 'true' : undefined}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={describedBy(name, field.help)}
          value={asString(name)}
          oninput={(e) => {
            working.attributes[name] = e.currentTarget.value;
            markTouched(name);
          }}
          onblur={() => markTouched(name)}
        />
      </label>
    {/if}
    {#if field.help}<p id={`${uid}-hint-${name}`} class="type-body text-muted mt-1">{field.help}</p>{/if}
    {#if errors[name]}<span id={`${uid}-err-${name}`} class="text-error type-meta">{errors[name]}</span>{/if}
  {/each}

  {#each flatSlots as slot (slot.name)}
    {#if slot.kind === 'markdown'}
      <label class="flex flex-col gap-label">
        <span class="type-body font-medium">{slot.label}{#if slot.required}<span data-testid="cairn-pk-req" class="text-error" aria-hidden="true">*</span>{/if}</span>
        <textarea
          class="textarea"
          aria-required={slot.required ? 'true' : undefined}
          aria-invalid={Boolean(errors[slot.name])}
          aria-describedby={slotDescribedBy(slot)}
          rows={3}
          value={slotString(slot.name)}
          oninput={(e) => {
            working.slots[slot.name] = e.currentTarget.value;
            markTouched(slot.name);
          }}
          onblur={() => markTouched(slot.name)}
        ></textarea>
      </label>
    {:else}
      <label class="flex flex-col gap-label">
        <span class="type-body font-medium">{slot.label}{#if slot.required}<span data-testid="cairn-pk-req" class="text-error" aria-hidden="true">*</span>{/if}</span>
        <input
          class="input"
          aria-required={slot.required ? 'true' : undefined}
          aria-invalid={Boolean(errors[slot.name])}
          aria-describedby={slotDescribedBy(slot)}
          value={slotString(slot.name)}
          oninput={(e) => {
            working.slots[slot.name] = e.currentTarget.value;
            markTouched(slot.name);
          }}
          onblur={() => markTouched(slot.name)}
        />
      </label>
    {/if}
    {#if slot.help}<p id={`${uid}-hint-${slot.name}`} class="type-body text-muted mt-1">{slot.help}</p>{/if}
    {#if errors[slot.name]}<span id={`${uid}-err-${slot.name}`} class="text-error type-meta">{errors[slot.name]}</span>{/if}
  {/each}

  {#each repeatableSlots as slot (slot.name)}
    {@const items = slotItems(slot.name)}
    {@const ids = slotIds(slot.name)}
    <fieldset class="rounded-box border border-[var(--cairn-card-border)] flex flex-col gap-2 p-2" aria-describedby={slotDescribedBy(slot)}>
      <legend class="type-body font-medium px-1">{slot.label}{#if slot.required}<span data-testid="cairn-pk-req" class="text-error" aria-hidden="true">*</span>{/if}</legend>
      <!-- Keyed by the parallel stable id so a mid-list removal drops the right node and focus follows the data; the value still binds to the canonical items[i] string the serializer reads. The visible row tag derives from itemLabel, falling back to the indexed label. -->
      {#each ids as id, i (id)}
        {@const label = rowLabel(slot, items[i] ?? '', i)}
        <!-- A refused slot marks its empty items, where the editor acts, and ties each to the message. -->
        {@const refusedItem = Boolean(errors[slot.name]) && !items[i]}
        <div class="flex items-center gap-2">
          <span class="flex-none type-label text-muted">{label}</span>
          <input
            class="input input-sm flex-1"
            aria-label={`${slot.label} ${i + 1}`}
            aria-invalid={refusedItem || undefined}
            aria-describedby={refusedItem ? describedBy(slot.name, undefined) : undefined}
            bind:value={items[i]}
          />
          <button type="button" class="btn btn-ghost btn-sm" aria-label={`Remove item ${i + 1}`} onclick={() => removeItem(slot.name, i)}>✕</button>
        </div>
      {/each}
      <button type="button" class="btn btn-sm self-start" onclick={() => addItem(slot.name)}>Add item</button>
      {#if slot.help}<p id={`${uid}-hint-${slot.name}`} class="type-body text-muted mt-1">{slot.help}</p>{/if}
      {#if errors[slot.name]}<span id={`${uid}-err-${slot.name}`} class="text-error type-meta">{errors[slot.name]}</span>{/if}
    </fieldset>
  {/each}

  <!-- Mounted empty, so a screen reader already tracks it when the first message lands. -->
  <p class="sr-only" role="status" aria-live="polite">
    {#each requiredAnnounced as [key, message] (key)}<span>{message}</span>{' '}{/each}
  </p>

  {#if formErrors.length}
    <div bind:this={alertEl} role="alert" tabindex="-1" class="alert alert-error type-body">
      {#if formErrors.length === 1}
        <span>{formErrors[0]}</span>
      {:else}
        <ul class="toolkit-list">
          {#each formErrors as message, i (i)}<li>{message}</li>{/each}
        </ul>
      {/if}
    </div>
  {/if}

  <button type="button" class="btn btn-primary btn-sm mt-2 self-start" disabled={incompleteState || pending} onclick={submit}>{submitLabel}</button>
</div>

// cairn-cms: the two focus-restore edges of an admin dialog. AdminDialog calls them for every
// dialog rendered through it, and a dialog that still draws its own element calls them from its
// open() and close(). Each dialog keeps its feature state (the step, the fetched plan, the
// typed-confirm input), so this stays two plain functions rather than a stateful factory.

/**
 * Resolve the focus-restore origin for a dialog open: the explicitly passed element (the click
 * target, when a handler captures `e.currentTarget`), else the document's current active element,
 * else `null`. A caller assigns the result to its origin variable.
 */
export function resolveDialogOrigin(explicit?: HTMLElement | null): HTMLElement | null {
  return explicit ?? (document.activeElement as HTMLElement | null) ?? null;
}

/**
 * Refocus a captured dialog-open origin on close. Returns `null` so a caller can clear its
 * origin variable in the same assignment: `xOrigin = refocusDialogOrigin(xOrigin);`.
 */
export function refocusDialogOrigin(origin: HTMLElement | null): null {
  origin?.focus();
  return null;
}

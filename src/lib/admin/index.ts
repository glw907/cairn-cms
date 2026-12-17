// cairn-cms: the public `/admin` barrel. The components a site mounts: `CairnAdmin`, the one facade
// that renders every built-in view; `CairnAdminShell`, the frame a custom screen renders inside;
// `CairnAdminError`, the admin's error page; and `CsrfField`, the token input every posting form
// carries. The views and their composed parts stay internal to the engine, reached through
// `CairnAdmin`. A general-purpose, domain-agnostic primitive (a formatter, a table shell, a labeled
// input) belongs on `/admin-toolkit` instead. The Warm Stone theme ships as a CSS side effect
// imported by the components that set `data-theme="cairn-admin"`.
export { default as CairnAdmin } from './CairnAdmin.svelte';
// WATCH: the rebuilt cairn command's admin.mount-shape check is expected to match the literal
// name CairnAdminShell, so renaming this export needs that check updated in the same change.
export { default as CairnAdminShell } from './CairnAdminShell.svelte';
export { default as CairnAdminError } from './CairnAdminError.svelte';
export { default as CsrfField } from './CsrfField.svelte';

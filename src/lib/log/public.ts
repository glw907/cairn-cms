// The /log subpath barrel. A consumer site importing structured logging in the engine's
// shape reaches it here. The engine's call sites import its own instance from emit.ts
// instead of the generic factory.
export { createLogger, REDACTED_LOG_KEYS } from './create.js';
export { CAIRN_LOG_EVENTS } from './events-list.js';
export type { CairnLogEvent } from './events.js';

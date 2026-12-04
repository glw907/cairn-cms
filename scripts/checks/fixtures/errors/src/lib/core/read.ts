import { CairnError } from '../diagnostics/error.js';

/** A busy failure the engine catches and answers itself. */
export class BusyError extends Error {}

/** Read a demo value, refusing a broken one. */
export function read(value: string): string {
  if (value === '') throw new CairnError('demo.broken', { message: 'the demo value is empty' });
  if (value === 'busy') throw new BusyError('busy');
  if (value === 'never') throw new Error(`cairn: unreachable value ${value}`);
  return value;
}

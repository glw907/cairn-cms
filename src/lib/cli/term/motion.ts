// cairn-cms: what moves on setup's screens without a key: the spinner, and the clocks beside it.
import type { Look } from './look.js';
import { drawKeys } from './rows.js';
import { MARGIN, type Row } from './text.js';

/** How long the spinner holds each frame, in milliseconds. */
const FRAME_MS = 120;

/**
 * Calls `onFrame` once for each frame of the spinner, with the milliseconds since the start, until the signal
 * aborts or the function it returns is called. A look without motion gets no calls.
 */
export function animate({ hasMotion }: Look, signal: AbortSignal, onFrame: (elapsed: number) => void): () => void {
  // A signal that has aborted sends no event to stop the timer.
  if (!hasMotion || signal.aborted) return () => {};
  const startedAt = performance.now();
  const timer = setInterval(() => onFrame(performance.now() - startedAt), FRAME_MS);
  const stop = () => clearInterval(timer);
  signal.addEventListener('abort', stop, { once: true });
  return stop;
}

/** Waits for a promise, and calls `onFrame` as `animate` does until it settles. */
export async function animateUntil<T>(
  promise: Promise<T>,
  { look, signal, onFrame }: { readonly look: Look; readonly signal: AbortSignal; readonly onFrame: (elapsed: number) => void },
): Promise<T> {
  const stop = animate(look, signal, onFrame);
  try {
    return await promise;
  } finally {
    stop();
  }
}

/** Draws the spinner's frame for a time since the start. */
export function drawSpinner(elapsed: number, { marks, paint }: Look): string {
  return paint('muted', marks.spinner[Math.floor(elapsed / FRAME_MS) % marks.spinner.length]);
}

/** Draws what setup is doing while the person waits, with the one key that works then. */
export function drawWork(words: string, elapsed: number, look: Look): Row[] {
  return [{ lead: `${MARGIN}${drawSpinner(elapsed, look)} `, text: words }, ...drawKeys(['Ctrl+C stop'], look)];
}

/** Counts the milliseconds left until a deadline, and none once it has passed. */
export function countLeft(deadline: Date, now: number): number {
  return Math.max(0, deadline.getTime() - now);
}

/** Writes a time as minutes and seconds, such as `5:12`. */
export function formatClock(elapsed: number): string {
  const seconds = Math.floor(elapsed / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

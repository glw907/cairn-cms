// cairn-cms: the keys setup's screens act on, read with Node's own key events. Node names a key by what
// the terminal sent for it, so this module turns those names into one small list, and hands typed and
// pasted text on as text.
import { emitKeypressEvents, type Interface, type Key as NodeKey } from 'node:readline';
import type { ReadStream } from 'node:tty';

const KEY_NAMES = ['up', 'down', 'left', 'right', 'home', 'end', 'backspace', 'delete', 'tab', 'enter', 'escape'] as const;

/** What a person pressed or pasted. A paste is one text, with its line breaks. */
export type Key =
  | { readonly kind: 'key'; readonly name: (typeof KEY_NAMES)[number] }
  | { readonly kind: 'text'; readonly text: string };

/** Whether the person pressed the named key. */
export function isKey(key: Key, name: (typeof KEY_NAMES)[number]): boolean {
  return key.kind === 'key' && key.name === name;
}

/** What a listener does with a key and with Ctrl+C. */
export interface KeyHandlers {
  onKey(key: Key): void;
  /** Called for Ctrl+C, even inside a paste. */
  onStop(): void;
}

/**
 * How long Node waits after a lone ESC byte for the rest of a key's sequence, in milliseconds. Its own
 * 500 reads as a stall, and on one machine a key's bytes arrive together.
 */
const ESCAPE_WAIT = 100;

/**
 * Whether a key is Escape, alone or with another key typed right behind it. Node reads those two as one key,
 * marked `meta`, or, before an arrow, as one whose bytes begin with two ESC. The other key is dropped, so
 * a quick Escape then Enter never enters anything.
 */
function hasEscape({ meta, sequence }: NodeKey): boolean {
  return meta === true || sequence?.startsWith('\x1b\x1b') === true;
}

/**
 * Puts the input in raw mode, so keys arrive one at a time, and calls back for each. The returned
 * function stops the calls and leaves raw mode.
 */
export function listenForKeys(input: ReadStream, { onKey, onStop }: KeyHandlers): () => void {
  let pasted: string | undefined;

  function onKeypress(typed: string | undefined, key: NodeKey): void {
    const { name, shift, sequence } = key;
    // Node calls the Enter key `return`. Shift+Tab does nothing, since Escape is the key for the way back.
    const wanted = name === 'return' ? 'enter' : name;
    const known = shift && name === 'tab' ? undefined : KEY_NAMES.find((candidate) => candidate === wanted);
    // Behind an ESC byte Node gives Ctrl+C no name, so its byte is what tells it.
    if (sequence?.endsWith('\x03')) {
      onStop();
    } else if (name === 'paste-start') {
      pasted = '';
    } else if (name === 'paste-end') {
      if (pasted) onKey({ kind: 'text', text: pasted });
      pasted = undefined;
    } else if (pasted !== undefined) {
      pasted += typed ?? '';
    } else if (hasEscape(key)) {
      onKey({ kind: 'key', name: 'escape' });
    } else if (known !== undefined) {
      onKey({ kind: 'key', name: known });
    } else if (typed !== undefined && !/\p{Cc}/u.test(typed)) {
      onKey({ kind: 'text', text: typed });
    }
  }

  // Node reads this one option of the interface it types here, and needs no other.
  emitKeypressEvents(input, { escapeCodeTimeout: ESCAPE_WAIT } as unknown as Interface);
  input.setRawMode(true);
  input.on('keypress', onKeypress);
  input.resume();
  return () => {
    input.off('keypress', onKeypress);
    input.setRawMode(false);
    input.pause();
  };
}

// cairn-cms: the keys setup's screens act on, read with Node's own key events. Node names a key by what
// the terminal sent for it, so this module turns those names into one small list, and hands typed and
// pasted text on as text.
import { emitKeypressEvents, type Key as NodeKey } from 'node:readline';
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
 * Puts the input in raw mode, so keys arrive one at a time, and calls back for each. The returned
 * function stops the calls and leaves raw mode.
 */
export function listenForKeys(input: ReadStream, { onKey, onStop }: KeyHandlers): () => void {
  let pasted: string | undefined;

  function onKeypress(typed: string | undefined, { name, ctrl, shift }: NodeKey): void {
    // Node calls the Enter key `return`. Shift+Tab means the way back, which no screen has.
    const wanted = name === 'return' ? 'enter' : name;
    const known = shift && name === 'tab' ? undefined : KEY_NAMES.find((key) => key === wanted);
    if (ctrl && name === 'c') {
      onStop();
    } else if (name === 'paste-start') {
      pasted = '';
    } else if (name === 'paste-end') {
      if (pasted) onKey({ kind: 'text', text: pasted });
      pasted = undefined;
    } else if (pasted !== undefined) {
      pasted += typed ?? '';
    } else if (known !== undefined) {
      onKey({ kind: 'key', name: known });
    } else if (typed !== undefined && !/\p{Cc}/u.test(typed)) {
      onKey({ kind: 'text', text: typed });
    }
  }

  emitKeypressEvents(input);
  input.setRawMode(true);
  input.on('keypress', onKeypress);
  input.resume();
  return () => {
    input.off('keypress', onKeypress);
    input.setRawMode(false);
    input.pause();
  };
}

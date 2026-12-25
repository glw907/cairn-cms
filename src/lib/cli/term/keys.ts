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

/** What a listener does with a key and with Ctrl+C. */
export interface KeyHandlers {
  onKey(key: Key): void;
  /** Called for Ctrl+C, even inside a paste. */
  onStop(): void;
}

/**
 * Calls back for each key until the returned function is called. The input must be in raw mode, or the
 * terminal holds each line until Enter.
 */
export function listenForKeys(input: ReadStream, { onKey, onStop }: KeyHandlers): () => void {
  let pasted: string | undefined;

  function onKeypress(typed: string | undefined, { name, ctrl, shift }: NodeKey): void {
    // Node calls the Enter key `return`. Shift+Tab means the way back, which no screen has.
    const known = KEY_NAMES.find((key) => key === (name === 'return' ? 'enter' : name));
    if (ctrl && name === 'c') {
      onStop();
    } else if (name === 'paste-start') {
      pasted = '';
    } else if (name === 'paste-end') {
      const text = pasted;
      pasted = undefined;
      if (text) onKey({ kind: 'text', text });
    } else if (pasted !== undefined) {
      pasted += typed ?? '';
    } else if (known !== undefined) {
      if (!(known === 'tab' && shift)) onKey({ kind: 'key', name: known });
    } else if (typed !== undefined && !/\p{Cc}/u.test(typed)) {
      onKey({ kind: 'text', text: typed });
    }
  }

  emitKeypressEvents(input);
  input.on('keypress', onKeypress);
  return () => void input.off('keypress', onKeypress);
}

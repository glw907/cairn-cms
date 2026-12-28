// cairn-cms: the keys setup's screens act on, read with Node's own key events. Node names a key by what
// the terminal sent for it, so this module turns those names into one small list, and hands typed and
// pasted text on as text. What the terminal itself sends in reply to setup is taken out first.
import { emitKeypressEvents, type Interface, type Key as NodeKey } from 'node:readline';
import { PassThrough } from 'node:stream';
import type { ReadStream } from 'node:tty';
import { createReplyFilter } from './replies.js';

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
interface KeyHandlers {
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

/** The keys of one input, for as long as setup runs. */
export interface KeyReader {
  /**
   * Puts the input in raw mode, so keys arrive one at a time, and calls back for each. Keys that were kept
   * come first, once the caller has returned. The returned function stops the calls, drops the keys that are
   * left, and leaves raw mode.
   */
  listen(handlers: KeyHandlers): () => void;
  /**
   * Puts the input in raw mode and calls back for each reply the terminal sends and for Ctrl+C. It keeps the
   * keys for the first `listen`. The returned function stops the calls and leaves raw mode.
   */
  listenForReplies(handlers: { onReply(reply: string): void; onStop(): void }): () => void;
}

/** Reads the keys of an input. It touches the input only between a `listen` and its end. */
export function createKeyReader(input: ReadStream): KeyReader {
  const typed = new PassThrough();
  const filter = createReplyFilter((bytes) => typed.write(bytes));
  /** Keys typed before the first screen, in order. */
  const kept: Key[] = [];
  let handlers: Partial<KeyHandlers> = {};
  let hasListened = false;
  let pasted: string | undefined;

  function onKeypress(text: string | undefined, key: NodeKey): void {
    const { name, shift, sequence } = key;
    // Node calls the Enter key `return`. Shift+Tab does nothing, since Escape is the key for the way back.
    const wanted = name === 'return' ? 'enter' : name;
    const known = shift && name === 'tab' ? undefined : KEY_NAMES.find((candidate) => candidate === wanted);
    // Behind an ESC byte Node gives Ctrl+C no name, so its byte is what tells it.
    if (sequence?.endsWith('\x03')) {
      handlers.onStop?.();
    } else if (name === 'paste-start') {
      pasted = '';
    } else if (name === 'paste-end') {
      if (pasted) hand({ kind: 'text', text: pasted });
      pasted = undefined;
    } else if (pasted !== undefined) {
      pasted += text ?? '';
    } else if (hasEscape(key)) {
      hand({ kind: 'key', name: 'escape' });
    } else if (known !== undefined) {
      hand({ kind: 'key', name: known });
    } else if (text !== undefined && !/\p{Cc}/u.test(text)) {
      hand({ kind: 'text', text });
    }
  }

  /** Hands a key on behind the kept ones. A key that comes after a screen's answer is dropped. */
  function hand(key: Key): void {
    if (handlers.onKey === undefined && hasListened) return;
    kept.push(key);
    handOverKept();
  }

  function handOverKept(): void {
    while (handlers.onKey !== undefined && kept.length > 0) handlers.onKey(kept.shift()!);
  }

  function start(next: Partial<KeyHandlers>): () => void {
    handlers = next;
    input.setRawMode(true);
    input.on('data', filter.read);
    input.resume();
    return () => {
      handlers = {};
      input.off('data', filter.read);
      input.setRawMode(false);
      input.pause();
    };
  }

  // Node reads this one option of the interface it types here, and needs no other.
  emitKeypressEvents(typed, { escapeCodeTimeout: ESCAPE_WAIT } as unknown as Interface);
  typed.on('keypress', onKeypress);

  return {
    listen(next) {
      hasListened = true;
      const stop = start(next);
      queueMicrotask(handOverKept);
      return () => {
        stop();
        kept.length = 0;
        pasted = undefined;
      };
    },
    listenForReplies({ onReply, onStop }) {
      const stop = start({ onStop });
      const stopWaiting = filter.awaitReplies(onReply);
      return () => {
        stopWaiting();
        stop();
      };
    },
  };
}

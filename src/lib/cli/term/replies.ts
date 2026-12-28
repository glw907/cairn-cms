// cairn-cms: tells the terminal's replies from a person's keys. Both arrive on the same input, and a
// reply can come late, in two pieces, or right behind a typed Escape. Setup asks two things: the
// background color (OSC 11) and the device attributes (DA1). Only those two replies are taken out.

const REPLY = /\x1b\]11;[ -~]{0,64}(?:\x07|\x1b\\)|\x1b\[\?[\d;]{0,64}c/g;

/** The start of a reply at the end of what was read. The length limit keeps a paste from being held whole. */
const UNFINISHED = /\x1b(?:\[(?:\?[\d;]{0,64})?|\](?:1(?:1(?:;[ -~]{0,64}\x1b?)?)?)?)?$/;

/** The start of a reply that a key can also be: a lone Escape, or the first two bytes of an arrow. */
const MAYBE_KEY = /^\x1b\[?$/;

/** How long to hold the start of a reply back for the rest of it, in milliseconds. */
const HOLD = 100;

/** Passes on what an input sends, without the terminal's replies. */
export interface ReplyFilter {
  /** Takes one read of the input. */
  read(chunk: Buffer | string): void;
  /**
   * Calls back with each reply until the returned function is called. A reply that comes at any other time
   * is dropped.
   */
  awaitReplies(onReply: (reply: string) => void): () => void;
}

/** Creates a filter that passes every byte but a reply's on, in order. */
export function createReplyFilter(pass: (bytes: Buffer) => void): ReplyFilter {
  // Each character stands for one byte, so a letter split over two reads comes out whole.
  let held = '';
  let timer: NodeJS.Timeout | undefined;
  let reportReply: ((reply: string) => void) | undefined;

  function passOn(bytes: string): void {
    if (bytes !== '') pass(Buffer.from(bytes, 'latin1'));
  }

  function release(): void {
    const bytes = held;
    held = '';
    passOn(bytes);
  }

  /** Limits how long the held bytes stay. While a reply is awaited, one that has begun stays until the wait ends. */
  function limitHold(): void {
    clearTimeout(timer);
    const isAwaited = reportReply !== undefined && !MAYBE_KEY.test(held);
    if (held !== '' && !isAwaited) timer = setTimeout(release, HOLD);
  }

  return {
    read(chunk) {
      const all = held + (typeof chunk === 'string' ? Buffer.from(chunk) : chunk).toString('latin1');
      const replies = all.match(REPLY) ?? [];
      const rest = all.replace(REPLY, '');
      const start = UNFINISHED.exec(rest)?.[0] ?? '';
      // Outside the wait a lone Escape is a key far more often than a reply, and holding it would slow it.
      held = reportReply === undefined && MAYBE_KEY.test(start) ? '' : start;
      limitHold();
      passOn(rest.slice(0, rest.length - held.length));
      for (const reply of replies) reportReply?.(reply);
    },
    awaitReplies(onReply) {
      reportReply = onReply;
      return () => {
        reportReply = undefined;
        limitHold();
      };
    },
  };
}

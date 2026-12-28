// cairn-cms: learns the terminal's background color by asking for it. kitty and Ghostty name it in no
// variable, but they answer OSC 11. Some terminals ignore that request, so a second one that nearly all
// of them answer (DA1, the device attributes) goes behind it, and its reply ends the wait.
import type { WriteStream } from 'node:tty';
import { dualGamutRatio } from '../../audit/contrast.js';
import type { KeyReader } from './keys.js';
import { listColors, type Ground } from './look.js';

const ASK_BACKGROUND = '\x1b]11;?\x1b\\';
const ASK_ATTRIBUTES = '\x1b[c';

/** How long a terminal that answers nothing holds setup up, in milliseconds. */
const WAIT = 1000;

/** A color as the reply names it: one to four hexadecimal digits for each channel. Some terminals add opacity. */
const BACKGROUND = /^\x1b\]11;rgba?:([\da-f]{1,4})\/([\da-f]{1,4})\/([\da-f]{1,4})(?![\da-f])/i;

/** The contrast that text needs, by WCAG 1.4.3, and that a mark needs, by 1.4.11. */
const TEXT_CONTRAST = 4.5;
const MARK_CONTRAST = 3;

/** What came of asking. */
export interface Asked {
  /** The background as `rgb(red green blue)`, or nothing when the terminal didn't say. */
  readonly background?: string;
  /** Whether the person pressed Ctrl+C during the wait. */
  readonly isStopped: boolean;
}

/** Asks the terminal for its background color. Keys typed meanwhile wait for the first screen. */
export function askBackground(output: WriteStream, keys: KeyReader): Promise<Asked> {
  return new Promise((resolve) => {
    let background: string | undefined;

    function end(isStopped: boolean): void {
      clearTimeout(timer);
      stopListening();
      resolve({ background, isStopped });
    }

    const timer = setTimeout(() => end(false), WAIT);
    const stopListening = keys.listenForReplies({
      onReply(reply) {
        if (reply.startsWith('\x1b]')) background = parseBackground(reply);
        else end(false);
      },
      onStop: () => end(true),
    });
    output.write(ASK_BACKGROUND + ASK_ATTRIBUTES);
  });
}

function parseBackground(reply: string): string | undefined {
  const channels = BACKGROUND.exec(reply)?.slice(1);
  // Each channel is a share of the largest number its digits can write.
  const bytes = channels?.map((digits) => Math.round((Number.parseInt(digits, 16) / (16 ** digits.length - 1)) * 255));
  return bytes && `rgb(${bytes.join(' ')})`;
}

/** Names the ground whose colors read on a background, or `mid` when neither set does. */
export function pickGround(background: string, depth: number): Ground {
  const isReadable = (ground: 'dark' | 'light') =>
    listColors(ground, depth).every(
      ({ color, isText }) => dualGamutRatio(color, background).srgb >= (isText ? TEXT_CONTRAST : MARK_CONTRAST),
    );
  return (['dark', 'light'] as const).find(isReadable) ?? 'mid';
}

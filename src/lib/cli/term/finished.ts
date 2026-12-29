// cairn-cms: setup's last screen, once the site is live. It takes no key and stays in the scrollback, so it prints
// every line at any window size.
import { formatClock } from './motion.js';
import { showOnce } from './once.js';
import { drawCallout, drawHeading, drawLeft, drawSetting, drawStage, paintSentence } from './rows.js';
import type { Size } from './draw.js';
import type { Look } from './look.js';
import type { Result, Terminal } from './terminal.js';
import { BLANK, MARGIN, type Row } from './text.js';

/** What the finished screen shows. A command in a line stands between backticks. */
export interface FinishedOptions {
  readonly siteName: string;
  /** The site's full address, such as `https://www.example.com`. */
  readonly address: string;
  /** The full address that signs the owner in once. Absent when an earlier run opened one that still works. */
  readonly signInLink?: string;
  /** What setup left in place, a line for each thing. A name to show in bold stands between double asterisks. */
  readonly left: readonly string[];
  /** What the person still has to look at, a line for each thing. */
  readonly attention: readonly string[];
  /** Milliseconds the run took. */
  readonly elapsed?: number;
}

/** Shows that the site is live, and finishes at once. */
export function showFinished(terminal: Terminal, options: FinishedOptions): Promise<Result<undefined>> {
  return showOnce(terminal, (size) => drawFinished(options, size, terminal.look));
}

function drawFinished({ siteName, address, signInLink, left, attention, elapsed }: FinishedOptions, { columns }: Size, look: Look): Row[] {
  const clock = elapsed === undefined ? undefined : formatClock(elapsed);
  return [
    ...drawStage({ title: 'Your site is live', stage: { name: 'Build', share: 1, clock }, columns }, look),
    drawSetting('Site name', siteName, look),
    drawSetting('Address', look.link(address), look),
    ...drawSignIn(address, signInLink, look),
    ...drawLeft(left, look),
    ...drawAttention(attention, look),
  ];
}

/** Draws the link that signs the owner in or, without one, where the owner gets another. */
function drawSignIn(address: string, link: string | undefined, look: Look): Row[] {
  if (link === undefined) {
    const page = look.link(`${address}/admin/login`);
    return [drawSetting('Sign in', `An earlier run of setup opened your sign-in link. If you can't find it or it no longer works, get a new one at ${page}`, look)];
  }
  return [
    drawSetting('Sign in', 'The link works once, for 10 minutes. Setup opened it in your browser.', look),
    BLANK,
    // At the margin, a long link has the most room before it wraps.
    { lead: MARGIN, text: look.link(link) },
  ];
}

/** Draws what needs the person as one callout, with a blank line between its parts. */
function drawAttention(lines: readonly string[], look: Look): Row[] {
  if (lines.length === 0) return [];
  const text = lines.map((line) => paintSentence(line, look)).join('\n\n');
  return [BLANK, ...drawHeading('Needs Attention', look), ...drawCallout('unknown', [{ lead: MARGIN, text }], look)];
}

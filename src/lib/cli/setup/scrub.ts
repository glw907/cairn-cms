// cairn-cms: the one place setup takes secrets out of text. A provider's error, git's output, and a
// request that failed can each quote a token, whole, cut short, or encoded, so every line a person or
// a log sees goes through `scrub` first. It matches short runs of characters and not whole values,
// because an error message often quotes only part of what it was given.
import { stripVTControlCharacters } from 'node:util';

/** The shortest run of a secret's characters that `scrub` removes. A shorter secret is matched whole. */
const RUN = 8;

/** What stands in the text where a secret was. */
const REMOVED = '[removed]';

/** What a screen drops or shows at no width, other than newlines and tabs. */
const UNSEEN = /(?![\n\t])[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/gu;

/**
 * Drops control sequences and every character the owner can't see. One inside a secret would hide it from the
 * scrubber, and the owner would still see the whole secret. So `cleanText` does
 * this before it scrubs.
 */
export function dropUnseen(text: string): string {
  return stripVTControlCharacters(text).replaceAll(UNSEEN, '');
}

/** Cleans text a provider had a part in: what no one can see goes first, and then every secret the run has met. */
export function cleanText(scrubber: Scrubber, text: string): string {
  return scrubber.scrub(dropUnseen(text));
}

/** Holds a run's secrets, and takes them out of text. */
export interface Scrubber {
  /** Adds a secret, so that `scrub` removes it from then on. An empty one is ignored. */
  add(secret: string): void;
  /**
   * Returns the text with `[removed]` in place of each run of eight or more characters that comes from
   * a secret, or from its lowercase, base64, base64url, or URL-encoded form. Give it whole lines: a secret that is
   * split between two calls can come through.
   */
  scrub(text: string): string;
}

/**
 * Lists the ways a secret can appear in text. Base64 spells the same bytes in three ways, by where they
 * fall in a group of three, so a secret inside a longer value, such as a Basic header, needs all three.
 */
function listForms(secret: string): string[] {
  const bytes = Buffer.from(secret);
  const base64 = [bytes.toString('base64')];
  if (secret.length >= RUN) {
    for (const before of [1, 2]) {
      const shifted = Buffer.concat([Buffer.alloc(before), bytes]).toString('base64').replace(/=+$/, '');
      // The first characters and the last also encode bits of the neighboring bytes, which vary.
      base64.push(shifted.slice(before + 1, -1));
    }
  }
  const base64url = base64.map((form) => form.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''));
  // A host name keeps only small letters, so a secret pasted into one comes back in them.
  return [secret, secret.toLowerCase(), encodeURIComponent(bytes.toString()), ...base64, ...base64url];
}

/** Makes a scrubber that holds no secret yet. */
export function createScrubber(): Scrubber {
  const runs = new Set<string>();
  return {
    add(secret) {
      if (secret === '') return;
      for (const form of listForms(secret)) {
        const size = Math.min(form.length, RUN);
        for (let at = 0; at + size <= form.length; at++) runs.add(form.slice(at, at + size));
      }
    },
    scrub(text) {
      let clean = '';
      // Where the last removed run stops. Runs that overlap or touch are removed as one.
      let end = -1;
      for (let at = 0; at < text.length; at++) {
        for (let size = Math.min(RUN, text.length - at); size > 0; size--) {
          if (!runs.has(text.slice(at, at + size))) continue;
          if (at > end) clean += REMOVED;
          end = Math.max(end, at + size);
          break;
        }
        if (at >= end) clean += text[at];
      }
      return clean;
    },
  };
}

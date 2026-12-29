// cairn-cms: the one place setup takes secrets out of text. A provider's error, git's output, and a
// request that failed can each quote a token, whole, cut short, or encoded, so every line a person or
// a log sees goes through `scrub` first. It matches short runs of characters and not whole values,
// because an error message often quotes only part of what it was given.

/** The shortest run of a secret's characters that `scrub` removes. A shorter secret is matched whole. */
const RUN = 8;

/** What stands in the text where a secret was. */
const REMOVED = '[removed]';

/** Holds a run's secrets, and takes them out of text. */
export interface Scrubber {
  /** Adds a secret, so that `scrub` removes it from then on. An empty one is ignored. */
  add(secret: string): void;
  /**
   * Returns the text with `[removed]` in place of each run of eight or more characters that comes from
   * a secret, or from its base64, base64url, or URL-encoded form.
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
  return [secret, encodeURIComponent(secret), ...base64, ...base64url];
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
      // Everything before `end` is copied or removed already. Runs that overlap or touch are removed as one.
      let end = 0;
      let removing = false;
      for (let at = 0; at < text.length; at++) {
        for (let size = Math.min(RUN, text.length - at); size > 0; size--) {
          if (!runs.has(text.slice(at, at + size))) continue;
          if (!removing) clean += REMOVED;
          removing = true;
          end = Math.max(end, at + size);
          break;
        }
        if (at < end) continue;
        clean += text[at];
        removing = false;
        end = at + 1;
      }
      return clean;
    },
  };
}

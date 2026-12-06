// cairn-cms: the re-announce counter a persistent live region shares across admin screens.

/** The mark the counter appends on odd counts: a zero-width space, never voiced. */
const REANNOUNCE_MARK = '​';

/** The host-supplied reads `createReannounce` needs, each a getter. */
export interface ReannounceParams {
  /**
   * The object a message arrives on, such as a form action result or a page load. A new object
   * counts as a fresh arrival even when it carries the same message.
   */
  getSource: () => unknown;
  /** The message to announce, or an empty string for none. */
  getMessage: () => string;
}

/**
 * Owns the text of a persistent live region that speaks a repeated message again. A live region
 * announces only when its text changes. Without help, a second identical refusal goes silent.
 * The counter bumps once per fresh source that carries a message. Each bump adds or drops a
 * zero-width mark: the region's text changes while the heard sentence stays the same.
 *
 * The first run bumps too. A message that arrived with a full-page post is heard once hydration
 * changes the text. The last source is a plain variable rather than state, which keeps the bump
 * from firing on the re-render it causes. Call the factory during component init, because it
 * registers an effect.
 */
export function createReannounce(params: ReannounceParams) {
  let count = $state(0);
  let lastSource: unknown;
  $effect(() => {
    const source = params.getSource();
    if (source !== lastSource) {
      lastSource = source;
      if (params.getMessage()) count++;
    }
  });
  const text = $derived.by(() => {
    const message = params.getMessage();
    if (!message) return '';
    return count % 2 === 1 ? `${message}${REANNOUNCE_MARK}` : message;
  });

  return {
    /** The live region's text: the message, with the mark on odd counts, or empty for none. */
    get text() {
      return text;
    },
    /** Speak the current message again, for a repeat that arrived with no new source. */
    bump() {
      count++;
    },
  };
}

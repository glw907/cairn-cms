// cairn-cms: the one place that listens for `pageshow`, which a screen needs to clear a flag the
// browser froze when it put the page in its back-forward cache. Internal to the admin screens.

/**
 * Run `reset` each time the page is shown and `when` holds. `when` defaults to every show; pass
 * {@link whenRestored} to run only for a page restored from the back-forward cache. Returns the
 * function that removes the listener: return it from an `$effect` as its cleanup, or call it
 * yourself when the caller has no effect to own it.
 */
export function resetOnPageShow(
  reset: () => void,
  when: (event: PageTransitionEvent) => boolean = () => true,
): () => void {
  const onPageShow = (event: PageTransitionEvent) => {
    if (when(event)) reset();
  };
  window.addEventListener('pageshow', onPageShow);
  return () => window.removeEventListener('pageshow', onPageShow);
}

/** A `when` for {@link resetOnPageShow} that holds only for a page restored from the cache. */
export const whenRestored = (event: PageTransitionEvent): boolean => event.persisted;

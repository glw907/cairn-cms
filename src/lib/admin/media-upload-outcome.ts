// The pure upload-envelope to outcome mapper. Every media upload surface's optimistic loop
// (the insert popover, the hero field, the upload and replace dialogs) posts the bytes and reads
// back a SvelteKit form-action result (or a manual-redirect Response shape); this turns that raw
// shape into the one decision a caller acts on: insert the reference, show a typed failure card,
// or treat the session as expired. Keeping it pure lets the branch logic unit-test without a
// browser or a real fetch.
//
// Node-safe (no @codemirror, no DOM): it imports only the MediaEntry and UploadResult types, which
// are erased at build time.
import type { MediaEntry } from '../media/manifest.js';
// `UploadResult` retired from the public barrel (the verify-wins resolution over the
// ranked relocate to `/media`); still exported at its declaring module for this file's typing.
import type { UploadResult } from '../sveltekit/content-routes-media-ingest.js';
import type { IngestFailureKind } from './client-ingest.js';
import { formatMediaToken } from '../content/media-reference.js';

/**
 * A failure the card surfaces. The ingest taxonomy plus a `generic` catch-all for a refuse reason
 *  with no specific author-facing card (a binding-missing, a length-required, a parse miss).
 */
export type UploadFailureKind = IngestFailureKind | 'generic';

/**
 * The outcome a media upload surface acts on. `inserted` swaps the placeholder for the reference and records
 *  the entry; `failed` cancels the placeholder and shows the typed card; `session-expired` cancels
 *  the placeholder and tells the author to sign in again.
 */
export type UploadOutcome =
  | { kind: 'inserted'; reference: string; record: MediaEntry; reused: boolean }
  | { kind: 'failed'; failure: UploadFailureKind }
  | { kind: 'session-expired' };

/**
 * The shape a caller hands in: either a parsed SvelteKit action result (success or failure) or a
 *  bare response signal for the redirect and network-error cases. The caller deserializes the body
 *  for the success and failure cases and passes the raw `response.type`/`response.status` for the
 *  redirect case, so this one mapper covers every branch.
 */
export type UploadEnvelope =
  | { type: 'success'; status?: number; data: UploadResult }
  | { type: 'failure'; status?: number; data?: { error?: string } }
  | { type: 'redirect'; status?: number }
  | { type: 'error'; status?: number }
  | { type: 'opaqueredirect'; status?: number };

// The server's snake_case refuse reasons mapped to a card kind. `too_large` keeps its card; an
// unsupported type reads as a decode failure to the author (the bytes the browser sent are a type
// the server will not store); `session_expired` is its outcome. Every other reason
// (`binding_missing`, `media_disabled`, `csrf`, `length_required`, `hash_collision`) is an
// operational refusal with no author-actionable specifics, so it collapses to the generic card.
// The map's values are this client-only UploadFailureKind vocabulary, kebab-case by its
// convention (client-ingest.ts's IngestFailureKind), not the server wire reason: the two
// vocabularies are independent and only the keys need to track the server's grammar.
const REFUSE_TO_FAILURE: Record<string, UploadFailureKind | 'session-expired'> = {
  too_large: 'too-large',
  unsupported_type: 'decode-unsupported',
  session_expired: 'session-expired',
};

/**
 * Map a parsed upload envelope to the single outcome the calling upload surface acts on. A
 * success envelope yields an `inserted` outcome carrying the reference, the record, and the
 * dedup flag. A failure envelope maps its refuse reason to a typed card, with `session-expired`
 * lifted to its outcome. An opaque or status-0 response (the guard's `redirect: 'manual'`
 * 303) is a session-expired signal, as is any redirect-typed result. An error-typed result with
 * a real status is a generic failure.
 */
export function uploadOutcome(envelope: UploadEnvelope): UploadOutcome {
  switch (envelope.type) {
    case 'success':
      return {
        kind: 'inserted',
        // Re-derive the reference from the validated record fields rather than trusting the loose
        // server `reference` string: the token is inserted unescaped into the markdown URL slot, so
        // the insert depends only on grammar-constrained fields (a 16-hex hash, a slugified slug)
        // instead of an arbitrary server string. Defense in depth, in case a future server path
        // returns a reference that does not match the record.
        reference: formatMediaToken({ slug: envelope.data.record.slug, hash: envelope.data.record.hash }),
        record: envelope.data.record,
        reused: envelope.data.reused,
      };
    case 'failure': {
      const reason = envelope.data?.error ?? '';
      const mapped = REFUSE_TO_FAILURE[reason];
      if (mapped === 'session-expired') return { kind: 'session-expired' };
      return { kind: 'failed', failure: mapped ?? 'generic' };
    }
    case 'redirect':
    case 'opaqueredirect':
      return { kind: 'session-expired' };
    case 'error':
      // A manual-redirect Response surfaces as type 'opaqueredirect' or status 0; a status-0 error
      // is that same expired-session signal. A real error status is a genuine transport failure.
      return (envelope.status ?? 0) === 0 ? { kind: 'session-expired' } : { kind: 'failed', failure: 'generic' };
  }
}

/**
 * Read an upload's raw response into the outcome its surface acts on, the one place every upload
 * surface parses that response. The guard's expired-session 303, fetched with `redirect: 'manual'`,
 * arrives as an opaque, status-0 response with no body, so it is `session-expired` before any parse.
 * A body that is not a serialized action result (an HTML error page from a 500, 502, or 504) fails
 * to parse and reads as a `generic` failure, so the surface cancels its placeholder and offers a
 * retry. The caller passes SvelteKit's `deserialize` from `$app/forms`, which exists only inside a
 * kit app; taking it as an argument keeps this module importable from Node.
 */
export async function readUploadResponse(
  res: Response,
  deserialize: (text: string) => unknown,
): Promise<UploadOutcome> {
  if (res.type === 'opaqueredirect' || res.status === 0) return { kind: 'session-expired' };
  try {
    return uploadOutcome(deserialize(await res.text()) as UploadEnvelope);
  } catch {
    return { kind: 'failed', failure: 'generic' };
  }
}

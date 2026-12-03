// The engine's one sender. Every message goes out through the Email Sending binding the caller
// passes, so a test fakes that binding and production passes the Worker's `EMAIL`. Mail sits
// below every layer that composes a message, so it names the message shape and nothing above it.
import { CairnError } from '../diagnostics/index.js';
import { log } from '../log/index.js';

/**
 * The message a built magic-link email carries. `replyTo` takes a single address only, since the
 * platform rejects an array there (live-probed 2026-07-07 during a consumer-site migration). The
 * shape is a subset of the Email Sending binding's message builder, so a Cloudflare `SendEmail`
 * binding accepts it with no cast.
 * @public
 */
export interface MagicLinkMessage {
  to: string;
  from: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

/**
 * The email-sending seam `CairnPlatformBindings['EMAIL']` references: a binding that takes a
 * built magic-link message. The return type is `Promise<unknown>`, not `Promise<void>`, so a
 * Cloudflare Email Sending binding's `SendEmail.send` (`@cloudflare/workers-types`), which
 * resolves `Promise<EmailSendResult>`, satisfies this structurally with no cast. A thrown error's
 * text reaches the structured log (scrubbed and truncated), so a binding-shaped transport must not
 * embed the message body or the magic link in what it throws.
 * @public
 */
export interface EmailSender {
  send(message: MagicLinkMessage): Promise<unknown>;
}

/**
 * Send one message through the binding passed in, and log `auth.link.sent` with the ID
 * Cloudflare returned.
 * @throws CairnError (`config.bindings-missing`) when the binding is absent.
 */
export async function sendEmail(binding: EmailSender | undefined, message: MagicLinkMessage): Promise<void> {
  if (!binding) {
    throw new CairnError('config.bindings-missing', { message: 'EMAIL binding is not configured' });
  }
  const result = await binding.send(message);
  // The binding returns `unknown` here, and a test fake returns nothing, so read the id defensively.
  const messageId = (result as { messageId?: string } | undefined)?.messageId;
  log.info('auth.link.sent', { email: message.to, messageId });
}

/**
 * Read the E_* code a Cloudflare Email Sending binding error carries (E_SENDER_NOT_VERIFIED,
 * E_DELIVERY_FAILED, and the rest of the set). The structured `code` property is the documented
 * shape, but it is unproven against the live binding, so a code embedded in the message is read as
 * a fallback. An error with neither returns undefined, and the record still logs cleanly.
 */
export function errorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  return String(err).match(/\bE_[A-Z][A-Z_]*\b/)?.[0];
}

/**
 * Map a magic-link send failure to its registered diagnostic condition, carrying the original error
 * as the cause. The not-verified code is the onboarding gap (a real-world consumer fault); the
 * live binding has also been observed throwing the bare "not a verified address" string with no
 * code, so that message maps to the same condition. Everything else is the generic send failure.
 * The caller logs the conditionId and code, and returns a send-error outcome.
 */
export function emailSendFailure(err: unknown): CairnError {
  const onboarding =
    errorCode(err) === 'E_SENDER_NOT_VERIFIED' || String(err).includes('not a verified address');
  return new CairnError(onboarding ? 'email.sender-not-onboarded' : 'email.send-failed', { cause: err });
}

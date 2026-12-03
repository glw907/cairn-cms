// The magic-link email's copy and layout. Auth composes the message; `mail` sends it.
import { escapeHtml } from '../escape.js';
import type { MagicLinkMessage } from '../mail/send.js';

/** Build the confirmation email. The link is the only action; the copy stays plain. */
export function buildMagicLinkMessage(input: {
  to: string;
  siteName: string;
  /** The runtime's `SenderConfig`, spelled structurally: this module loads in the site-shaped type program, which must not reach the render pipeline through `site/types`. */
  sender: { from: string; replyTo?: string };
  link: string;
}): MagicLinkMessage {
  const { to, siteName, sender, link } = input;
  const subject = `Sign in to ${siteName}`;
  const expiry = 'The link expires in 10 minutes.';
  const ignore = 'If you didn’t request it, you can ignore this email.';
  const text = `${siteName}\n\nSign in: ${link}\n\n${expiry}\n${ignore}`;
  // Both `link` and `siteName` are escaped: the site name is site config, and the link lands in
  // an attribute and in text. Mail clients strip <style> and remote assets, so the layout is
  // inline styles on a one-cell table, in fixed hex values near the admin's Warm Stone neutrals.
  const name = escapeHtml(siteName);
  const href = escapeHtml(link);
  const font = "font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
  const html =
    `<div style="background:#f6f3f0;padding:24px;${font};color:#3a3632">` +
    `<div style="max-width:480px;margin:0 auto;background:#fcfaf8;border:1px solid #e1dcd7;border-radius:8px;padding:32px">` +
    `<p style="margin:0 0 24px;font-size:18px;font-weight:600">${name}</p>` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr>` +
    `<td style="background:#6a45c9;border-radius:6px"><a href="${href}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">Sign in</a></td>` +
    `</tr></table>` +
    `<p style="margin:0 0 24px;font-size:14px;word-break:break-all">${href}</p>` +
    `<p style="margin:0 0 8px;font-size:14px">${expiry}</p>` +
    `<p style="margin:0;font-size:14px;color:#6b645d">${ignore}</p>` +
    `</div></div>`;
  return { to, from: sender.from, subject, html, text, replyTo: sender.replyTo };
}

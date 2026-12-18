import 'server-only';
import { APP_NAME, COMPANY_NAME } from './config';

// Emails go out through Resend (RESEND_API_KEY and EMAIL_FROM, e.g. "QRS Sign <sign@yourdomain.com>" on a domain verified in Resend).
// Without them nothing is sent: the message is printed in the server log and the dashboard shows the signing link to copy by hand.
// NOTIFY_EMAIL gets a copy of declines and completed documents.

const KEY = process.env.RESEND_API_KEY || '';
const FROM = process.env.EMAIL_FROM || '';
export const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || '';
export const EMAIL_READY = Boolean(KEY && FROM);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout({ heading, paragraphs = [], button, note }) {
  const p = paragraphs.map((t) => `<p style="margin:0 0 14px;font:15px/1.6 Arial,sans-serif;color:#1f2a37">${esc(t)}</p>`).join('');
  const b = button
    ? `<p style="margin:24px 0"><a href="${esc(button.href)}" style="display:inline-block;padding:14px 26px;background:#0b2440;color:#ffffff;text-decoration:none;border-radius:4px;font:bold 14px Arial,sans-serif;letter-spacing:.04em">${esc(button.label)}</a></p>`
    : '';
  const n = note ? `<p style="margin:18px 0 0;font:12px/1.6 Arial,sans-serif;color:#6b7280">${esc(note)}</p>` : '';
  return `<!doctype html><html><body style="margin:0;background:#f4f5f7;padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:6px">
<tr><td style="padding:18px 28px;background:#0b2440;border-radius:6px 6px 0 0;font:bold 15px Arial,sans-serif;letter-spacing:.08em;color:#d4b572">${esc(APP_NAME.toUpperCase())}</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font:bold 20px/1.3 Arial,sans-serif;color:#0b2440">${esc(heading)}</h1>${p}${b}${n}
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e5e7eb;font:12px/1.5 Arial,sans-serif;color:#6b7280">Sent by ${esc(COMPANY_NAME)} through ${esc(APP_NAME)}. If you weren't expecting this, you can ignore it.</td></tr>
</table></td></tr></table></body></html>`;
}

function text({ heading, paragraphs = [], button, note }) {
  return [heading, '', ...paragraphs, '', button ? `${button.label}: ${button.href}` : '', note || ''].filter((l) => l !== undefined).join('\n');
}

export async function sendEmail({ to, subject, attachments, ...content }) {
  if (!to) return { sent: false, reason: 'no address' };
  if (!EMAIL_READY) {
    console.log(`\n[email not sent: RESEND_API_KEY / EMAIL_FROM not set]\nTo: ${to}\nSubject: ${subject}\n${text(content)}\n`);
    return { sent: false, reason: 'email not configured' };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], subject, html: layout(content), text: text(content), ...(attachments ? { attachments } : {}) }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error('[email] Resend refused the message', res.status, body.slice(0, 200));
    return { sent: false, reason: `Resend ${res.status}` };
  }
  return { sent: true };
}

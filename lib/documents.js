import 'server-only';
import { APP_NAME, COMPANY_NAME, CONSENT_TEXT, CONSENT_VERSION, LINK_DAYS, MAX_SIGNERS } from './config';
import { appUrl } from './auth';
import { newId, newToken, sameHash, sha256 } from './crypto';
import { NOTIFY_EMAIL, sendEmail } from './email';
import { buildSignedPdf, inspectPdf } from './pdf';
import { getDoc, getFile, listDocs, putFile, saveDoc } from './store';

// A document and everything that happens to it. Shape:
// { id, title, message, status: 'sent' | 'completed' | 'declined' | 'voided', createdAt, updatedAt, completedAt,
//   original: { file, name, size, pages, sha256 }, final: { file, sha256 } | null,
//   signers: [{ id, name, email, status: 'pending' | 'viewed' | 'signed' | 'declined', tokenHash, linkExpires, sentAt, viewedAt,
//               consent: { version, at }, signature: { kind: 'typed' | 'drawn', text | image }, signedAt, signedIp, signedUa,
//               declinedAt, declineReason }],
//   events: [{ at, type, summary, signerId?, ip?, ua? }] }
// Signing links look like /sign/<docId>.<signerId>.<token>; only the token's SHA-256 is stored.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const now = () => new Date().toISOString();
const event = (doc, type, summary, extra = {}) => doc.events.push({ at: now(), type, summary, ...extra });
export const signLink = async (doc, signer, token) => `${await appUrl()}/sign/${doc.id}.${signer.id}.${token}`;

export async function allDocuments() {
  const docs = await listDocs();
  return docs.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}
export const findDocument = (id) => (/^[A-Za-z0-9_-]{6,40}$/.test(id) ? getDoc(id) : null);

// ---------- Creating and sending ----------
export function cleanSigners(list) {
  const signers = [];
  for (const s of Array.isArray(list) ? list : []) {
    const name = String(s?.name || '').trim().slice(0, 120);
    const email = String(s?.email || '').trim().toLowerCase().slice(0, 200);
    if (!name && !email) continue;
    if (!name) return { error: 'Every signer needs a name.' };
    if (!EMAIL_RE.test(email)) return { error: `"${email || name}" needs a valid email address.` };
    if (signers.some((x) => x.email === email)) return { error: `${email} is listed twice.` };
    signers.push({ name, email });
  }
  if (!signers.length) return { error: 'Add at least one signer.' };
  if (signers.length > MAX_SIGNERS) return { error: `At most ${MAX_SIGNERS} signers per document.` };
  return { signers };
}

export async function createDocument({ title, message, fileName, bytes, signers, client }) {
  const t = String(title || '').trim().slice(0, 160);
  if (!t) return { error: 'Give the document a title.' };
  const check = await inspectPdf(bytes);
  if (check.error) return check;
  const list = cleanSigners(signers);
  if (list.error) return list;

  const id = newId();
  const doc = {
    id,
    title: t,
    message: String(message || '').trim().slice(0, 2000),
    status: 'sent',
    createdAt: now(),
    updatedAt: now(),
    completedAt: null,
    original: { file: `${id}-original.pdf`, name: String(fileName || 'document.pdf').replace(/[^\w .()-]/g, '_').slice(0, 120), size: bytes.length, pages: check.pages, sha256: sha256(bytes) },
    final: null,
    signers: list.signers.map((s) => ({ id: newId(6), name: s.name, email: s.email, status: 'pending' })),
    events: [],
  };
  await putFile(doc.original.file, bytes);
  event(doc, 'created', `Document created from ${doc.original.name} (SHA-256 ${doc.original.sha256.slice(0, 16)}...)`, client);
  const links = await sendLinks(doc, doc.signers.map((s) => s.id), client);
  await saveDoc(doc);
  return { doc, links };
}

// A fresh link for each listed signer (an earlier link stops working), emailed to them. Returns the links so the dashboard can show
// them once, for copying when email isn't set up or didn't arrive.
async function sendLinks(doc, signerIds, client = {}) {
  const links = [];
  for (const signer of doc.signers.filter((s) => signerIds.includes(s.id))) {
    if (signer.status === 'signed' || signer.status === 'declined') continue;
    const token = newToken();
    signer.tokenHash = sha256(token);
    signer.sentAt = now();
    signer.linkExpires = new Date(Date.now() + LINK_DAYS * 86400000).toISOString();
    const url = await signLink(doc, signer, token);
    const mail = await sendEmail({
      to: signer.email,
      subject: `Please sign: ${doc.title}`,
      heading: `${COMPANY_NAME} sent you a document to sign`,
      paragraphs: [`Hi ${signer.name},`, `"${doc.title}" is ready for your signature.`, ...(doc.message ? [doc.message] : []), `The link works for ${LINK_DAYS} days and only for you. Please don't forward this email.`],
      button: { label: 'Review and sign', href: url },
      note: `Questions about the document? Reply to the sender. Signing with ${APP_NAME} takes about a minute.`,
    });
    event(doc, 'sent', `Signing link sent to ${signer.name} <${signer.email}>${mail.sent ? '' : ' (email not sent: link shared from the dashboard)'}`, { signerId: signer.id, ...client });
    links.push({ signerId: signer.id, name: signer.name, email: signer.email, url, emailed: mail.sent });
  }
  doc.updatedAt = now();
  return links;
}

export async function resendLink(doc, signerId, client) {
  if (doc.status !== 'sent') return { error: 'This document is no longer waiting for signatures.' };
  const links = await sendLinks(doc, [signerId], client);
  await saveDoc(doc);
  return { links };
}

export async function voidDocument(doc, reason, client) {
  if (doc.status !== 'sent') return { error: 'Only a document waiting for signatures can be voided.' };
  doc.status = 'voided';
  for (const s of doc.signers) s.tokenHash = null;
  event(doc, 'voided', `Voided by the sender${reason ? `: ${String(reason).slice(0, 300)}` : ''}`, client);
  doc.updatedAt = now();
  await saveDoc(doc);
  return { ok: true };
}

// ---------- Signing ----------
// Finds the document and signer for a signing link. Errors are worded for the signer.
export async function openLink(key) {
  const [docId, signerId, token] = String(key || '').split('.');
  if (!docId || !signerId || !token) return { error: 'This link is not complete. Open it again from your email.' };
  const doc = await findDocument(docId);
  const signer = doc?.signers.find((s) => s.id === signerId);
  if (!doc || !signer || !signer.tokenHash || !sameHash(signer.tokenHash, sha256(token))) {
    if (doc?.status === 'voided') return { error: 'The sender cancelled this document.' };
    return { error: 'This link has expired or was replaced by a newer one. Use the latest email, or ask the sender to resend it.' };
  }
  if (new Date(signer.linkExpires) < new Date() && signer.status !== 'signed') return { error: 'This link has expired. Ask the sender to send a new one.' };
  return { doc, signer };
}

export async function markViewed(doc, signer, client) {
  if (signer.status !== 'pending' || doc.status !== 'sent') return;
  signer.status = 'viewed';
  signer.viewedAt = now();
  event(doc, 'viewed', `${signer.name} opened the document`, { signerId: signer.id, ...client });
  doc.updatedAt = now();
  await saveDoc(doc);
}

export async function signDocument(doc, signer, input, client) {
  if (doc.status !== 'sent') return { error: doc.status === 'completed' ? 'This document is already complete.' : 'This document is no longer open for signing.' };
  if (signer.status === 'signed') return { error: 'You have already signed this document.' };
  if (signer.status === 'declined') return { error: 'You declined this document.' };
  if (input.consent !== true) return { error: 'Please agree to use electronic records and signatures first.' };
  const name = String(input.name || '').trim().slice(0, 120);
  if (name.length < 2) return { error: 'Type your full name.' };
  let signature;
  if (input.kind === 'drawn') {
    const image = String(input.image || '');
    if (!image.startsWith('data:image/png;base64,') || image.length < 800 || image.length > 600000) return { error: 'Draw your signature in the box first.' };
    signature = { kind: 'drawn', image };
  } else {
    signature = { kind: 'typed', text: name };
  }
  signer.name = name;
  signer.consent = { version: CONSENT_VERSION, at: now(), text: CONSENT_TEXT };
  signer.signature = signature;
  signer.status = 'signed';
  signer.signedAt = now();
  signer.signedIp = client.ip;
  signer.signedUa = client.ua;
  event(doc, 'consented', `${name} agreed to electronic records and signatures (disclosure ${CONSENT_VERSION})`, { signerId: signer.id, ...client });
  event(doc, 'signed', `${name} signed (${signature.kind === 'drawn' ? 'drawn signature' : 'typed name adopted as signature'})`, { signerId: signer.id, ...client });
  doc.updatedAt = now();
  if (doc.signers.every((s) => s.status === 'signed')) await completeDocument(doc);
  await saveDoc(doc);
  return { ok: true, completed: doc.status === 'completed' };
}

export async function declineDocument(doc, signer, reason, client) {
  if (doc.status !== 'sent' || signer.status === 'signed') return { error: 'This document can no longer be declined.' };
  signer.status = 'declined';
  signer.declinedAt = now();
  signer.declineReason = String(reason || '').trim().slice(0, 500);
  doc.status = 'declined';
  // The others' links keep working, but only to show that the document was declined (signing is closed once status isn't 'sent')
  event(doc, 'declined', `${signer.name} declined to sign${signer.declineReason ? `: ${signer.declineReason}` : ''}`, { signerId: signer.id, ...client });
  doc.updatedAt = now();
  await saveDoc(doc);
  if (NOTIFY_EMAIL) {
    await sendEmail({ to: NOTIFY_EMAIL, subject: `Declined: ${doc.title}`, heading: `${signer.name} declined to sign`, paragraphs: [`"${doc.title}" was declined by ${signer.name} <${signer.email}>.`, signer.declineReason ? `Their reason: ${signer.declineReason}` : 'They gave no reason.'], button: { label: 'Open in the dashboard', href: `${await appUrl()}/documents/${doc.id}` } });
  }
  return { ok: true };
}

// Everyone signed: build the signed PDF, keep its hash, email everyone a download link (their own signing link, which keeps working for
// downloading the signed copy until it expires)
async function completeDocument(doc) {
  doc.status = 'completed';
  doc.completedAt = now();
  event(doc, 'completed', 'All signers signed; the signed copy was created');
  const original = await getFile(doc.original.file);
  const bytes = await buildSignedPdf(doc, original);
  const file = `${doc.id}-signed.pdf`;
  await putFile(file, bytes);
  doc.final = { file, sha256: sha256(bytes), size: bytes.length };
  const attach = bytes.length < 9 * 1024 * 1024 ? [{ filename: `${doc.title.replace(/[^\w .-]/g, '').slice(0, 60) || 'document'} (signed).pdf`, content: Buffer.from(bytes).toString('base64') }] : undefined;
  for (const s of doc.signers) {
    await sendEmail({
      to: s.email,
      subject: `Completed: ${doc.title}`,
      heading: 'Everyone has signed',
      paragraphs: [`Hi ${s.name},`, attach ? `"${doc.title}" is complete. The signed copy is attached, with a certificate showing who signed and when.` : `"${doc.title}" is complete. The signed copy is too large to attach; reply to this email and the sender will send it another way.`, 'Keep it for your records.'],
      note: `Document ID ${doc.id}. SHA-256 of the signed file: ${doc.final.sha256}`,
      attachments: attach,
    });
  }
  if (NOTIFY_EMAIL) {
    await sendEmail({ to: NOTIFY_EMAIL, subject: `Completed: ${doc.title}`, heading: 'A document was signed by everyone', paragraphs: [`"${doc.title}" is complete.`], button: { label: 'Open in the dashboard', href: `${await appUrl()}/documents/${doc.id}` }, attachments: attach });
  }
}

// ---------- Verifying a copy ----------
// The document a PDF belongs to: its signed copy (kind 'signed') or the unsigned original that was uploaded (kind 'original')
export async function findByHash(hash) {
  const docs = await listDocs();
  const signed = docs.find((d) => d.final?.sha256 === hash);
  if (signed) return { doc: signed, kind: 'signed' };
  const original = docs.find((d) => d.original?.sha256 === hash);
  return original ? { doc: original, kind: 'original' } : null;
}

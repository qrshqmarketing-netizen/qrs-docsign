import 'server-only';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { APP_NAME, COMPANY_NAME } from './config';

// PDF work with pdf-lib: checking an upload, and building the signed copy. The signed copy is the original, every page stamped with the
// document ID along the bottom, followed by a signatures page and a certificate of completion (the audit trail). Its SHA-256 is computed
// after it's built and kept with the document, so anyone can check a copy against it on /verify.

const NAVY = rgb(0.043, 0.141, 0.251);
const GREY = rgb(0.42, 0.45, 0.5);
const LINE = rgb(0.85, 0.86, 0.88);

export async function inspectPdf(bytes) {
  const head = Buffer.from(bytes.slice(0, 1024)).toString('latin1');
  if (!head.includes('%PDF-')) return { error: 'That file is not a PDF.' };
  try {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const pages = pdf.getPageCount();
    if (!pages) return { error: 'That PDF has no pages.' };
    return { pages };
  } catch (e) {
    if (/encrypt/i.test(e.message)) return { error: 'That PDF is password-protected or encrypted. Save an unprotected copy and upload that.' };
    return { error: 'That PDF could not be read. Try saving it again (Print to PDF) and uploading the new copy.' };
  }
}

export const when = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pacific = d.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
  return `${pacific} (${d.toISOString().replace('.000', '')})`;
};

// Word wrap for the standard fonts; characters they can't draw are dropped
function clean(s) {
  return String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}
function wrap(text, font, size, width) {
  const words = clean(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) <= width || !line) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

// A simple flowing writer: adds pages as it runs out of room
function writer(pdf, fonts, title) {
  const W = 612, H = 792, M = 54; // US Letter, 0.75 in margins
  let page, y;
  const newPage = () => {
    page = pdf.addPage([W, H]);
    y = H - M;
    page.drawText(clean(APP_NAME.toUpperCase()), { x: M, y, size: 9, font: fonts.bold, color: rgb(0.83, 0.71, 0.45) });
    page.drawText(clean(title), { x: M, y: y - 22, size: 18, font: fonts.bold, color: NAVY });
    y -= 52;
  };
  newPage();
  const room = (h) => {
    if (y - h < M + 20) newPage();
  };
  return {
    W, M,
    get page() { return page; },
    get y() { return y; },
    gap(h) { y -= h; },
    text(t, { size = 10, font = fonts.regular, color = rgb(0.12, 0.16, 0.22), indent = 0, lead = 1.45 } = {}) {
      for (const l of wrap(t, font, size, W - 2 * M - indent)) {
        room(size * lead);
        page.drawText(l, { x: M + indent, y: y - size, size, font, color });
        y -= size * lead;
      }
    },
    pair(label, value) {
      const lines = wrap(value, fonts.regular, 10, W - 2 * M - 150);
      room(14 * lines.length);
      page.drawText(clean(label), { x: M, y: y - 10, size: 9, font: fonts.bold, color: GREY });
      lines.forEach((l, i) => page.drawText(l, { x: M + 150, y: y - 10 - i * 14, size: 10, font: fonts.regular }));
      y -= 14 * lines.length + 4;
    },
    rule() {
      room(14);
      page.drawLine({ start: { x: M, y: y - 6 }, end: { x: W - M, y: y - 6 }, thickness: 0.7, color: LINE });
      y -= 16;
    },
    room,
  };
}

export async function buildSignedPdf(doc, originalBytes) {
  const pdf = await PDFDocument.load(originalBytes, { updateMetadata: false });
  const fonts = {
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    script: await pdf.embedFont(StandardFonts.TimesRomanItalic),
  };

  // 1. The document ID along the bottom of every original page
  const stamp = clean(`${APP_NAME} document ${doc.id} - electronically signed - see the certificate at the end`);
  for (const p of pdf.getPages()) {
    const { width } = p.getSize();
    const size = 6.5;
    const w = fonts.regular.widthOfTextAtSize(stamp, size);
    p.drawText(stamp, { x: Math.max(8, (width - w) / 2), y: 8, size, font: fonts.regular, color: GREY });
  }

  // 2. Signatures
  const s = writer(pdf, fonts, 'Signatures');
  s.text(`${doc.title}`, { size: 12, font: fonts.bold });
  s.text(`Document ${doc.id}, ${doc.original.pages} page${doc.original.pages === 1 ? '' : 's'} before this one, sent by ${COMPANY_NAME.replace(/\.$/, '')}.`, { color: GREY });
  s.gap(10);
  for (const signer of doc.signers) {
    s.room(150);
    s.rule();
    s.text(signer.name, { size: 11, font: fonts.bold });
    s.text(signer.email, { color: GREY });
    s.gap(6);
    const sig = signer.signature;
    if (sig?.kind === 'drawn' && sig.image?.startsWith('data:image/png;base64,')) {
      const png = await pdf.embedPng(Buffer.from(sig.image.split(',')[1], 'base64'));
      const scale = Math.min(220 / png.width, 70 / png.height, 1);
      s.room(80);
      s.page.drawImage(png, { x: s.M, y: s.y - png.height * scale, width: png.width * scale, height: png.height * scale });
      s.gap(png.height * scale + 6);
    } else if (sig?.kind === 'typed') {
      s.room(40);
      s.page.drawText(clean(sig.text), { x: s.M, y: s.y - 26, size: 26, font: fonts.script, color: NAVY });
      s.gap(36);
    }
    s.page.drawLine({ start: { x: s.M, y: s.y }, end: { x: s.M + 260, y: s.y }, thickness: 0.6, color: GREY });
    s.gap(6);
    s.pair('Signed', when(signer.signedAt));
    s.pair('Method', sig?.kind === 'drawn' ? 'Drawn on screen' : 'Typed name, adopted as signature');
    s.pair('IP address', signer.signedIp || 'unknown');
  }

  // 3. Certificate of completion
  const c = writer(pdf, fonts, 'Certificate of completion');
  c.pair('Document', doc.title);
  c.pair('Document ID', doc.id);
  c.pair('Original file', `${doc.original.name} (${doc.original.pages} pages)`);
  c.pair('Original SHA-256', doc.original.sha256);
  c.pair('Sent by', COMPANY_NAME);
  c.pair('Created', when(doc.createdAt));
  c.pair('Completed', when(doc.completedAt));
  c.gap(8);
  c.text('Signers', { size: 12, font: fonts.bold });
  for (const signer of doc.signers) {
    c.rule();
    c.pair('Name', signer.name);
    c.pair('Email', signer.email);
    c.pair('Consent', `Agreed to electronic records and signatures (disclosure version ${signer.consent?.version || '-'}) at ${when(signer.consent?.at)}`);
    c.pair('Viewed', when(signer.viewedAt));
    c.pair('Signed', when(signer.signedAt));
    c.pair('IP address', signer.signedIp || 'unknown');
    c.pair('Browser', signer.signedUa || 'unknown');
  }
  c.gap(8);
  c.text('Audit trail', { size: 12, font: fonts.bold });
  c.rule();
  for (const e of doc.events) {
    c.text(`${when(e.at)}  ${e.summary}${e.ip ? `  (IP ${e.ip})` : ''}`, { size: 8.5 });
  }
  c.gap(10);
  c.text(`The SHA-256 of this signed file is kept by ${APP_NAME}. To check that a copy hasn't been changed, upload it on the verify page of the site that sent it.`, { size: 8.5, color: GREY });

  pdf.setTitle(`${clean(doc.title)} (signed)`);
  pdf.setProducer(APP_NAME);
  pdf.setModificationDate(new Date(doc.completedAt));
  return pdf.save();
}

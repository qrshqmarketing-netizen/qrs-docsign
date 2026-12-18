import { NextResponse } from 'next/server';
import { adminRequestError, clientInfo } from '@/lib/auth';
import { MAX_PDF_BYTES } from '@/lib/config';
import { createDocument } from '@/lib/documents';

// Create a document from the upload and send the signing links
export async function POST(request) {
  const denied = await adminRequestError(request);
  if (denied) return NextResponse.json({ error: denied }, { status: 401 });
  let form;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'The upload did not arrive. Try again.' }, { status: 400 });
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') return NextResponse.json({ error: 'Choose the PDF to send.' }, { status: 400 });
  if (file.size > MAX_PDF_BYTES) return NextResponse.json({ error: 'That PDF is too large.' }, { status: 413 });
  let signers;
  try {
    signers = JSON.parse(String(form.get('signers') || '[]'));
  } catch {
    return NextResponse.json({ error: 'The signer list could not be read.' }, { status: 400 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const client = { by: 'sender', ...(await clientInfo()) };
  const result = await createDocument({ title: form.get('title'), message: form.get('message'), fileName: file.name, bytes, signers, client });
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ id: result.doc.id, links: result.links });
}

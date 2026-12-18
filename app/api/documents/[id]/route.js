import { NextResponse } from 'next/server';
import { adminRequestError, clientInfo } from '@/lib/auth';
import { findDocument, resendLink, voidDocument } from '@/lib/documents';

// Dashboard actions on one document: { action: 'resend', signerId } or { action: 'void', reason }
export async function POST(request, ctx) {
  const denied = await adminRequestError(request);
  if (denied) return NextResponse.json({ error: denied }, { status: 401 });
  const { id } = await ctx.params;
  const doc = await findDocument(id);
  if (!doc) return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const client = { by: 'sender', ...(await clientInfo()) };
  let result;
  if (body.action === 'resend') {
    if (!doc.signers.some((s) => s.id === body.signerId)) return NextResponse.json({ error: 'Signer not found.' }, { status: 404 });
    result = await resendLink(doc, body.signerId, client);
  } else if (body.action === 'void') {
    result = await voidDocument(doc, body.reason, client);
  } else {
    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }
  if (result.error) return NextResponse.json({ error: result.error }, { status: 409 });
  return NextResponse.json(result);
}

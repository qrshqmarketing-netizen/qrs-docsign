import { NextResponse } from 'next/server';
import { clientInfo, sameOrigin } from '@/lib/auth';
import { declineDocument, openLink, signDocument } from '@/lib/documents';

// The signer's actions: { action: 'sign', consent: true, name, kind: 'typed' | 'drawn', image? } or { action: 'decline', reason }
export async function POST(request, ctx) {
  if (!(await sameOrigin(request))) return NextResponse.json({ error: 'Please sign from the link in your email.' }, { status: 403 });
  const { key } = await ctx.params;
  const { doc, signer, error } = await openLink(key);
  if (error) return NextResponse.json({ error }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const client = { by: 'signer', ...(await clientInfo()) };
  if (body.action === 'sign') {
    const result = await signDocument(doc, signer, body, client);
    if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ state: result.completed ? 'completed' : 'signed' });
  }
  if (body.action === 'decline') {
    const result = await declineDocument(doc, signer, body.reason, client);
    if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ state: 'declined' });
  }
  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}

import { NextResponse } from 'next/server';
import { adminRequestError } from '@/lib/auth';
import { findByHash } from '@/lib/documents';
import { shortDate } from '@/lib/labels';

export async function POST(request) {
  const denied = await adminRequestError(request);
  if (denied) return NextResponse.json({ error: denied }, { status: 401 });
  const { hash } = await request.json().catch(() => ({}));
  if (!/^[a-f0-9]{64}$/.test(String(hash || ''))) return NextResponse.json({ error: 'Bad fingerprint.' }, { status: 400 });
  const found = await findByHash(hash);
  if (!found) return NextResponse.json({ match: false });
  return NextResponse.json({ match: true, kind: found.kind, id: found.doc.id, title: found.doc.title, completed: shortDate(found.doc.completedAt) });
}

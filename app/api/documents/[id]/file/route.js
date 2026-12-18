import { isAdmin } from '@/lib/auth';
import { findDocument } from '@/lib/documents';
import { getFile } from '@/lib/store';

// Download the original or the signed PDF from the dashboard
export async function GET(request, ctx) {
  if (!(await isAdmin())) return new Response('Please log in.', { status: 401 });
  const { id } = await ctx.params;
  const doc = await findDocument(id);
  const kind = new URL(request.url).searchParams.get('kind');
  const file = kind === 'signed' ? doc?.final?.file : doc?.original?.file;
  const bytes = file ? await getFile(file) : null;
  if (!bytes) return new Response('Not found.', { status: 404 });
  const name = `${doc.title.replace(/[^\w .-]/g, '').slice(0, 60) || 'document'}${kind === 'signed' ? ' (signed)' : ''}.pdf`;
  return new Response(bytes, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' } });
}

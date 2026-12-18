import { openLink } from '@/lib/documents';
import { getFile } from '@/lib/store';

// The signed copy, once everyone has signed
export async function GET(_request, ctx) {
  const { key } = await ctx.params;
  const { doc, error } = await openLink(key);
  if (error) return new Response(error, { status: 403 });
  const bytes = doc.final ? await getFile(doc.final.file) : null;
  if (!bytes) return new Response('The signed copy is not ready yet.', { status: 404 });
  const name = `${doc.title.replace(/[^\w .-]/g, '').slice(0, 60) || 'document'} (signed).pdf`;
  return new Response(bytes, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' } });
}

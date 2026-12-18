import { openLink } from '@/lib/documents';
import { getFile } from '@/lib/store';

// The original PDF, for the signer to read (shown inline in the signing page's viewer)
export async function GET(_request, ctx) {
  const { key } = await ctx.params;
  const { doc, error } = await openLink(key);
  if (error) return new Response(error, { status: 403 });
  const bytes = await getFile(doc.original.file);
  if (!bytes) return new Response('Not found.', { status: 404 });
  return new Response(bytes, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="document.pdf"', 'Cache-Control': 'private, no-store' } });
}

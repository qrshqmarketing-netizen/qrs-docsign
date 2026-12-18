import AdminBar from '@/components/AdminBar';
import NewDocumentForm from '@/components/NewDocumentForm';
import { requireAdmin } from '@/lib/auth';
import { MAX_PDF_BYTES, MAX_SIGNERS } from '@/lib/config';

export const metadata = { title: 'Send a document' };

export default async function NewDocumentPage() {
  await requireAdmin();
  return (
    <>
      <AdminBar />
      <main className="wrap narrow stack">
        <div>
          <h1>Send a document to sign</h1>
          <p className="muted">Upload a finished PDF and add the people who need to sign it. Each signer gets their own link; when everyone has signed, all of you receive the signed copy with a certificate of who signed and when.</p>
        </div>
        <NewDocumentForm maxBytes={MAX_PDF_BYTES} maxSigners={MAX_SIGNERS} />
      </main>
    </>
  );
}

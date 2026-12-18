import AdminBar from '@/components/AdminBar';
import VerifyForm from '@/components/VerifyForm';
import { requireAdmin } from '@/lib/auth';

export const metadata = { title: 'Verify a PDF' };

// Check a PDF someone sends back against the records: the file's SHA-256 is computed in the browser and looked up, so the file itself
// is never uploaded
export default async function VerifyPage() {
  await requireAdmin();
  return (
    <>
      <AdminBar />
      <main className="wrap narrow stack">
        <div>
          <h1>Verify a PDF</h1>
          <p className="muted">Choose a PDF to check whether it is exactly a signed copy (or an original) sent from here. Any change to the file, even one character, makes it not match. The file stays on your computer: only its fingerprint (SHA-256) is checked.</p>
        </div>
        <VerifyForm />
      </main>
    </>
  );
}

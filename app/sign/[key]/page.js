import { APP_NAME, COMPANY_NAME, CONSENT_TEXT } from '@/lib/config';
import { clientInfo } from '@/lib/auth';
import { markViewed, openLink } from '@/lib/documents';
import SignForm from '@/components/SignForm';

export const metadata = { title: 'Review and sign', referrer: 'same-origin' };

// The page a signer opens from their email. The link itself is the key (lib/documents.js openLink); opening it is logged as "viewed".
export default async function SignPage({ params }) {
  const { key } = await params;
  const { doc, signer, error } = await openLink(key);
  if (error) {
    return (
      <Shell>
        <div className="card center stack">
          <div className="big-icon" aria-hidden="true">!</div>
          <h1>This link can&rsquo;t be used</h1>
          <p className="muted">{error}</p>
        </div>
      </Shell>
    );
  }
  await markViewed(doc, signer, { by: 'signer', ...(await clientInfo()) });
  const others = doc.signers.filter((s) => s.id !== signer.id);
  return (
    <>
      <header className="sign-head">
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          <p className="eyebrow">{APP_NAME} · from {COMPANY_NAME}</p>
          <h1>{doc.title}</h1>
          <p style={{ margin: 0, opacity: 0.85 }}>
            For {signer.name}
            {others.length ? ` · also signing: ${others.map((s) => s.name).join(', ')}` : ''}
          </p>
        </div>
      </header>
      <main className="wrap stack" style={{ maxWidth: 900 }}>
        {doc.message ? <div className="card"><p className="muted" style={{ margin: 0 }}>Message from the sender</p><p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{doc.message}</p></div> : null}
        <SignForm
          signKey={key}
          state={signer.status === 'signed' ? (doc.status === 'completed' ? 'completed' : 'signed') : doc.status !== 'sent' ? doc.status : 'open'}
          name={signer.name}
          pages={doc.original.pages}
          consentText={CONSENT_TEXT}
        />
      </main>
      <footer className="foot">
        {APP_NAME} · Document {doc.id}
      </footer>
    </>
  );
}

function Shell({ children }) {
  return (
    <>
      <header className="sign-head"><div style={{ maxWidth: 900, margin: '0 auto' }}><p className="eyebrow">{APP_NAME}</p></div></header>
      <main className="wrap" style={{ maxWidth: 560 }}>{children}</main>
    </>
  );
}

import Link from 'next/link';
import AdminBar from '@/components/AdminBar';
import { requireAdmin } from '@/lib/auth';
import { allDocuments } from '@/lib/documents';
import { EMAIL_READY } from '@/lib/email';
import { DOC_STATUS, shortDate } from '@/lib/labels';
import { STORE_KIND } from '@/lib/store';

export const metadata = { title: { absolute: 'Documents · QRS Sign' } };

export default async function Dashboard() {
  await requireAdmin();
  const docs = await allDocuments();
  const count = (s) => docs.filter((d) => d.status === s).length;
  return (
    <>
      <AdminBar />
      <main className="wrap stack">
        <div className="row between">
          <h1 style={{ margin: 0 }}>Documents</h1>
          <Link className="btn btn-gold" href="/documents/new">
            Send a document
          </Link>
        </div>
        {!EMAIL_READY ? (
          <p className="notice">
            Email isn&rsquo;t set up yet (<code>RESEND_API_KEY</code> and <code>EMAIL_FROM</code>), so signing links aren&rsquo;t emailed: copy each one from the document page and send it yourself.
          </p>
        ) : null}
        {STORE_KIND === 'local' ? <p className="hint">Documents are stored on this computer (.data). Set the Supabase variables before deploying.</p> : null}
        <div className="counts">
          <div className="count"><b>{count('sent')}</b><span>Waiting for signatures</span></div>
          <div className="count"><b>{count('completed')}</b><span>Completed</span></div>
          <div className="count"><b>{count('declined')}</b><span>Declined</span></div>
          <div className="count"><b>{count('voided')}</b><span>Voided</span></div>
        </div>
        <section className="card" aria-label="All documents">
          {docs.length ? (
            <ul className="doc-list">
              {docs.map((d) => {
                const signed = d.signers.filter((s) => s.status === 'signed').length;
                return (
                  <li key={d.id}>
                    <Link href={`/documents/${d.id}`}>
                      <span>
                        <b>{d.title}</b>
                        <br />
                        <small>{d.signers.map((s) => s.name).join(', ')}</small>
                      </span>
                      <small>
                        {signed} of {d.signers.length} signed · {shortDate(d.updatedAt)}
                      </small>
                      <span className={`pill s-${d.status}`}>{DOC_STATUS[d.status]}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              No documents yet. <Link href="/documents/new">Send your first one.</Link>
            </p>
          )}
        </section>
      </main>
    </>
  );
}

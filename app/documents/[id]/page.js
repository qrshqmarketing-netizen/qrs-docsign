import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminBar from '@/components/AdminBar';
import DocActions, { SentLinks } from '@/components/DocActions';
import { requireAdmin } from '@/lib/auth';
import { findDocument } from '@/lib/documents';
import { EMAIL_READY } from '@/lib/email';
import { DOC_STATUS, SIGNER_STATUS, shortDate } from '@/lib/labels';

export const metadata = { title: 'Document' };

export default async function DocumentPage({ params }) {
  await requireAdmin();
  const { id } = await params;
  const doc = await findDocument(id);
  if (!doc) notFound();
  const open = doc.status === 'sent';
  return (
    <>
      <AdminBar />
      <main className="wrap stack">
        <p className="muted" style={{ margin: 0 }}>
          <Link href="/">Documents</Link> / {doc.title}
        </p>
        <div className="row between">
          <div>
            <h1 style={{ marginBottom: 6 }}>{doc.title}</h1>
            <span className={`pill s-${doc.status}`}>{DOC_STATUS[doc.status]}</span>
          </div>
          <div className="row">
            <a className="btn btn-line" href={`/api/documents/${doc.id}/file?kind=original`}>Original PDF</a>
            {doc.final ? <a className="btn btn-gold" href={`/api/documents/${doc.id}/file?kind=signed`}>Signed PDF</a> : null}
          </div>
        </div>

        <SentLinks docId={doc.id} emailReady={EMAIL_READY} />

        <section className="card">
          <h2>Signers</h2>
          <div className="scroll">
            <table className="table">
              <thead>
                <tr><th>Signer</th><th>Status</th><th>Last step</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {doc.signers.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.name}</b><br /><small>{s.email}</small></td>
                    <td><span className={`pill s-${s.status}`}>{SIGNER_STATUS[s.status]}</span></td>
                    <td><small>{shortDate(s.signedAt || s.declinedAt || s.viewedAt || s.sentAt)}{s.declineReason ? <><br />&ldquo;{s.declineReason}&rdquo;</> : null}</small></td>
                    <td>{open && s.status !== 'signed' ? <DocActions docId={doc.id} signerId={s.id} kind="resend" /> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2>Details</h2>
          <table className="table">
            <tbody>
              <tr><th scope="row">Document ID</th><td className="hash">{doc.id}</td></tr>
              <tr><th scope="row">Original file</th><td>{doc.original.name} ({doc.original.pages} pages)</td></tr>
              <tr><th scope="row">Original SHA-256</th><td className="hash">{doc.original.sha256}</td></tr>
              {doc.final ? <tr><th scope="row">Signed SHA-256</th><td className="hash">{doc.final.sha256}</td></tr> : null}
              <tr><th scope="row">Created</th><td>{shortDate(doc.createdAt)}</td></tr>
              {doc.completedAt ? <tr><th scope="row">Completed</th><td>{shortDate(doc.completedAt)}</td></tr> : null}
              {doc.message ? <tr><th scope="row">Message</th><td>{doc.message}</td></tr> : null}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>Audit trail</h2>
          <div className="scroll">
            <table className="table">
              <thead><tr><th>When</th><th>What happened</th><th>IP address</th></tr></thead>
              <tbody>
                {doc.events.map((e, i) => (
                  <tr key={i}><td style={{ whiteSpace: 'nowrap' }}><small>{shortDate(e.at)}</small></td><td>{e.summary}</td><td><small>{e.ip || ''}</small></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {open ? (
          <section className="card">
            <h2>Cancel this document</h2>
            <p className="muted">Voiding stops every signing link. It can&rsquo;t be undone; send a new document instead.</p>
            <DocActions docId={doc.id} kind="void" />
          </section>
        ) : null}
      </main>
    </>
  );
}

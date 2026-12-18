'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

async function post(docId, body) {
  const res = await fetch(`/api/documents/${docId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

// Resend one signer's link (a new link replaces the old one) or void the document
export default function DocActions({ docId, signerId, kind }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');

  async function run(body) {
    setBusy(true);
    setError('');
    try {
      const data = await post(docId, body);
      if (data.links) {
        const saved = JSON.parse(sessionStorage.getItem(`links:${docId}`) || '[]').filter((l) => !data.links.some((n) => n.signerId === l.signerId));
        sessionStorage.setItem(`links:${docId}`, JSON.stringify([...saved, ...data.links]));
        window.dispatchEvent(new Event('ds-links'));
      }
      router.refresh();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  if (kind === 'void') {
    return (
      <div className="stack">
        {error ? <p className="error">{error}</p> : null}
        <div className="field">
          <label htmlFor="void-reason">Reason (optional, kept in the audit trail)</label>
          <input id="void-reason" type="text" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
        </div>
        <button className="btn btn-danger" disabled={busy} onClick={() => window.confirm('Void this document? Every signing link stops working.') && run({ action: 'void', reason })}>
          Void document
        </button>
      </div>
    );
  }
  return (
    <>
      <button className="btn btn-line btn-small" disabled={busy} onClick={() => run({ action: 'resend', signerId })}>
        {busy ? 'Sending...' : 'Send a new link'}
      </button>
      {error ? <p className="error">{error}</p> : null}
    </>
  );
}

// The links just created (kept in this browser tab only, since only their hashes are stored). Shown so they can be copied and sent by
// hand when email isn't set up or didn't arrive.
export function SentLinks({ docId, emailReady }) {
  const [links, setLinks] = useState([]);
  useEffect(() => {
    const read = () => setLinks(JSON.parse(sessionStorage.getItem(`links:${docId}`) || '[]'));
    read();
    window.addEventListener('ds-links', read);
    return () => window.removeEventListener('ds-links', read);
  }, [docId]);
  if (!links.length) return null;
  return (
    <section className="card stack" aria-label="Signing links">
      <div>
        <h2>Signing links</h2>
        <p className="muted" style={{ margin: 0 }}>
          {emailReady ? 'These were emailed. You can also copy them here; they are shown only in this browser tab.' : 'Email is not set up, so send each person their own link. They are shown only in this browser tab; use "Send a new link" to make a new one later.'}
        </p>
      </div>
      {links.map((l) => (
        <div key={l.signerId}>
          <b>{l.name}</b> <small>{l.email}{l.emailed ? ' · emailed' : ''}</small>
          <div className="link-box">
            <input type="text" readOnly value={l.url} onFocus={(e) => e.target.select()} aria-label={`Signing link for ${l.name}`} />
            <button className="btn btn-line btn-small" onClick={() => navigator.clipboard?.writeText(l.url)}>Copy</button>
          </div>
        </div>
      ))}
    </section>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

// Title, PDF, an optional message and the signers; posts to /api/documents and opens the new document's page, which shows each signing
// link once (to copy when email isn't set up).
export default function NewDocumentForm({ maxBytes, maxSigners }) {
  const router = useRouter();
  const [signers, setSigners] = useState([{ name: '', email: '' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (i, key, value) => setSigners((list) => list.map((s, j) => (j === i ? { ...s, [key]: value } : s)));

  async function submit(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const file = form.get('file');
    if (!file || !file.size) return setError('Choose the PDF to send.');
    if (file.size > maxBytes) return setError(`That PDF is larger than ${Math.round(maxBytes / 1048576)} MB.`);
    form.set('signers', JSON.stringify(signers));
    setBusy(true);
    try {
      const res = await fetch('/api/documents', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
      sessionStorage.setItem(`links:${data.id}`, JSON.stringify(data.links));
      router.push(`/documents/${data.id}?sent=1`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <form className="card stack" onSubmit={submit} noValidate>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <div className="field">
        <label htmlFor="title">Document title</label>
        <input id="title" name="title" type="text" required maxLength={160} placeholder="Roof replacement agreement, 123 Main St" />
      </div>
      <div className="field">
        <label htmlFor="file">PDF</label>
        <input id="file" name="file" type="file" accept="application/pdf,.pdf" required />
        <p className="hint">Up to {Math.round(maxBytes / 1048576)} MB. Signatures are added on a signatures page at the end, with a certificate of completion.</p>
      </div>
      <div className="field">
        <label htmlFor="message">Message to signers (optional)</label>
        <textarea id="message" name="message" maxLength={2000} placeholder="Here is the agreement we went over. Let us know if you have any questions." />
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 700, marginBottom: 8 }}>Signers</legend>
        {signers.map((s, i) => (
          <div className="signer-row" key={i}>
            <div>
              <label htmlFor={`name${i}`}>Full name</label>
              <input id={`name${i}`} type="text" value={s.name} onChange={(e) => update(i, 'name', e.target.value)} autoComplete="off" />
            </div>
            <div>
              <label htmlFor={`email${i}`}>Email</label>
              <input id={`email${i}`} type="email" value={s.email} onChange={(e) => update(i, 'email', e.target.value)} autoComplete="off" />
            </div>
            {signers.length > 1 ? (
              <button type="button" className="btn btn-line btn-small" onClick={() => setSigners((list) => list.filter((_, j) => j !== i))}>
                Remove
              </button>
            ) : (
              <span />
            )}
          </div>
        ))}
        {signers.length < maxSigners ? (
          <button type="button" className="btn btn-line btn-small" style={{ marginTop: 10 }} onClick={() => setSigners((list) => [...list, { name: '', email: '' }])}>
            Add another signer
          </button>
        ) : null}
        <p className="hint">Everyone can sign in any order. If anyone declines, the document closes.</p>
      </fieldset>
      <button className="btn btn-gold" type="submit" disabled={busy}>
        {busy ? 'Sending...' : 'Send for signature'}
      </button>
    </form>
  );
}

'use client';

import Link from 'next/link';
import { useState } from 'react';

export default function VerifyForm() {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function check(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setResult(null);
    try {
      const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
      const res = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hash }) });
      const data = await res.json();
      setResult({ name: file.name, hash, ...data });
    } catch {
      setResult({ error: 'The file could not be checked. Try again.' });
    }
    setBusy(false);
  }

  return (
    <div className="card stack">
      <div className="field">
        <label htmlFor="verify-file">PDF to check</label>
        <input id="verify-file" type="file" accept="application/pdf,.pdf" onChange={check} />
      </div>
      {busy ? <p className="muted">Checking...</p> : null}
      {result?.error ? <p className="error">{result.error}</p> : null}
      {result && !result.error ? (
        result.match ? (
          <div className="success">
            <b>Match.</b> {result.name} is {result.kind === 'signed' ? 'the signed copy' : 'the unsigned original'} of <Link href={`/documents/${result.id}`}>{result.title}</Link>
            {result.kind === 'signed' ? `, completed ${result.completed}` : ''}.
          </div>
        ) : (
          <div className="error">
            <b>No match.</b> {result.name} is not a file sent from here, or it was changed after signing.
          </div>
        )
      ) : null}
      {result?.hash ? <p className="hash" style={{ margin: 0 }}>SHA-256 {result.hash}</p> : null}
    </div>
  );
}

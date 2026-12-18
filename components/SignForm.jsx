'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

// What the signer does: read the PDF, agree to electronic records, adopt a signature (typed name or drawn), sign; or decline.
// state: 'open' | 'signed' (waiting for others) | 'completed' | 'declined' | 'voided'
export default function SignForm({ signKey, state: initial, name: initialName, pages, consentText }) {
  const [state, setState] = useState(initial);
  const [name, setName] = useState(initialName);
  const [consent, setConsent] = useState(false);
  const [kind, setKind] = useState('typed');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const pad = useRef(null);
  const errorBox = useRef(null);
  // On a phone the message would be off screen above the form: bring it into view
  useEffect(() => {
    if (error) errorBox.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [error]);
  const pdfUrl = `/api/sign/${signKey}/pdf`;

  async function send(body) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/sign/${signKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
      setState(data.state);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  function sign(event) {
    event.preventDefault();
    if (!consent) return setError('Please check the box to agree to use electronic records and signatures.');
    if (name.trim().length < 2) return setError('Type your full name.');
    let image;
    if (kind === 'drawn') {
      image = pad.current?.image();
      if (!image) return setError('Draw your signature in the box, or switch to "Type".');
    }
    send({ action: 'sign', consent: true, name, kind, image });
  }

  if (state !== 'open') return <Done state={state} signKey={signKey} />;

  return (
    <>
      <section className="card stack" aria-label="The document">
        <h2 style={{ margin: 0 }}>1. Read the document</h2>
        <a className="btn btn-line doc-open" href={pdfUrl} target="_blank" rel="noopener">
          Open the document ({pages} page{pages === 1 ? '' : 's'})
        </a>
        <iframe className="viewer" src={`${pdfUrl}#view=FitH`} title="The document to sign" />
        <p className="hint viewer-hint" style={{ margin: 0 }}>If the document doesn&rsquo;t show above, use &ldquo;Open the document&rdquo;.</p>
      </section>

      <form className="card stack" onSubmit={sign} aria-label="Sign">
        <h2 style={{ margin: 0 }}>2. Sign</h2>
        {error ? <p className="error" role="alert" ref={errorBox}>{error}</p> : null}
        <div className="consent">
          {consentText.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <label className="check" style={{ marginTop: 10 }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I agree to use electronic records and signatures, and I have reviewed the document.</span>
          </label>
        </div>
        <div className="field">
          <label htmlFor="signer-name">Your full name</label>
          <input id="signer-name" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} />
        </div>
        <div>
          <label id="sig-label">Your signature</label>
          <div className="tabs" role="group" aria-labelledby="sig-label">
            <button type="button" aria-pressed={kind === 'typed'} onClick={() => setKind('typed')}>Type</button>
            <button type="button" aria-pressed={kind === 'drawn'} onClick={() => setKind('drawn')}>Draw</button>
          </div>
          {kind === 'typed' ? <div className="typed" aria-label="Your typed signature">{name || 'Your name'}</div> : <Pad ref={pad} />}
        </div>
        <p className="hint" style={{ margin: 0 }}>By selecting &ldquo;Sign document&rdquo; you adopt this as your signature on this document.</p>
        <button className="btn btn-gold" type="submit" disabled={busy}>
          {busy ? 'Signing...' : 'Sign document'}
        </button>
        <details className="decline">
          <summary>I don&rsquo;t want to sign this</summary>
          <div className="stack" style={{ marginTop: 10 }}>
            <div className="field">
              <label htmlFor="decline-reason">Reason (optional, shared with the sender)</label>
              <input id="decline-reason" type="text" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            </div>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => window.confirm('Decline this document? The sender will be told.') && send({ action: 'decline', reason })}>
              Decline to sign
            </button>
          </div>
        </details>
      </form>
    </>
  );
}

function Done({ state, signKey }) {
  const text = {
    signed: ['Thank you, you have signed', 'We are waiting for the other signers. When everyone has signed, you will get the signed copy by email.'],
    completed: ['Everyone has signed', 'The signed copy, with a certificate of who signed and when, is ready. It has also been emailed to you.'],
    declined: ['This document was declined', 'The sender has been told. Nothing else is needed from you.'],
    voided: ['The sender cancelled this document', 'Nothing else is needed from you.'],
  }[state] || ['This document is closed', ''];
  return (
    <div className="card center stack">
      <div className="big-icon" aria-hidden="true">{state === 'signed' || state === 'completed' ? '✓' : '–'}</div>
      <h2>{text[0]}</h2>
      <p className="muted">{text[1]}</p>
      {state === 'completed' ? (
        <p><a className="btn btn-gold" href={`/api/sign/${signKey}/signed`}>Download the signed copy</a></p>
      ) : null}
    </div>
  );
}

// A drawing pad: pointer events (mouse, pen, touch), scaled for sharp lines on high-density screens. image() returns a PNG data URL, or
// null when nothing was drawn.
const Pad = forwardRef(function Pad(_, ref) {
  const canvas = useRef(null);
  const strokes = useRef(0);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = canvas.current;
    const scale = window.devicePixelRatio || 1;
    const box = c.getBoundingClientRect();
    c.width = Math.round(box.width * scale);
    c.height = Math.round(box.height * scale);
    const g = c.getContext('2d');
    g.scale(scale, scale);
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#0b2440';
    let drawing = false;
    const point = (e) => {
      const r = c.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const down = (e) => {
      drawing = true;
      c.setPointerCapture(e.pointerId);
      const [x, y] = point(e);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 0.1, y + 0.1);
      g.stroke();
    };
    const move = (e) => {
      if (!drawing) return;
      const [x, y] = point(e);
      g.lineTo(x, y);
      g.stroke();
    };
    const up = () => {
      if (!drawing) return;
      drawing = false;
      strokes.current += 1;
      setEmpty(false);
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    return () => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
      c.removeEventListener('pointercancel', up);
    };
  }, []);

  const clear = () => {
    const c = canvas.current;
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    strokes.current = 0;
    setEmpty(true);
  };
  useImperativeHandle(ref, () => ({ image: () => (strokes.current ? canvas.current.toDataURL('image/png') : null) }));

  return (
    <div className="pad">
      <canvas ref={canvas} aria-label="Draw your signature here with your finger, a pen or the mouse" role="img" />
      <span className="line" aria-hidden="true" />
      {!empty ? (
        <button type="button" className="btn btn-line btn-small clear" onClick={clear}>
          Clear
        </button>
      ) : null}
    </div>
  );
});

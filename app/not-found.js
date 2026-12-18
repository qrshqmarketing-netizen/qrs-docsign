import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="wrap narrow" style={{ paddingTop: 80 }}>
      <div className="card center stack">
        <h1>Not found</h1>
        <p className="muted">That page or document doesn&rsquo;t exist.</p>
        <p><Link href="/">Back to documents</Link></p>
      </div>
    </main>
  );
}

import Link from 'next/link';
import { APP_NAME } from '@/lib/config';

// The dashboard's top bar. Log out is a form post (app/api/logout), so it works without JavaScript.
export default function AdminBar() {
  return (
    <header className="bar">
      <div className="bar-in">
        <Link className="brand" href="/">
          {APP_NAME}
        </Link>
        <nav aria-label="Dashboard">
          <Link href="/">Documents</Link>
          <Link href="/documents/new">New document</Link>
          <Link href="/verify">Verify a PDF</Link>
          <form action="/api/logout" method="post">
            <button type="submit">Log out</button>
          </form>
        </nav>
      </div>
    </header>
  );
}

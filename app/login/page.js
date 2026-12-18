import { redirect } from 'next/navigation';
import { APP_NAME } from '@/lib/config';
import { DEV_PASSWORD, isAdmin, usingDevPassword } from '@/lib/auth';

export const metadata = { title: 'Log in' };

const ERRORS = { password: 'That password is not right.', slow: 'Too many tries. Wait a few minutes and try again.', site: 'Please log in from this site.' };

export default async function LoginPage({ searchParams }) {
  if (await isAdmin()) redirect('/');
  const { e } = await searchParams;
  return (
    <main className="wrap narrow" style={{ maxWidth: 420, paddingTop: 80 }}>
      <div className="card stack">
        <div>
          <p className="brand" style={{ color: 'var(--gold-ink)' }}>{APP_NAME}</p>
          <h1>Log in</h1>
          <p className="muted">The dashboard for sending documents to sign.</p>
        </div>
        {ERRORS[e] ? <p className="error" role="alert">{ERRORS[e]}</p> : null}
        {usingDevPassword() ? (
          <p className="notice">
            Running locally without <code>ADMIN_PASSWORD</code>: the password is <b>{DEV_PASSWORD}</b>. Set your own in <code>.env.local</code>.
          </p>
        ) : null}
        <form action="/api/login" method="post" className="stack">
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
          </div>
          <button className="btn" type="submit">Log in</button>
        </form>
      </div>
    </main>
  );
}

import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { BASE_URL, IS_PROD } from './config';
import { hmac, sameHash, sha256 } from './crypto';

// The dashboard login: one shared password (ADMIN_PASSWORD) and a signed cookie that lasts 12 hours. Signing links don't use this; they
// carry their own token (lib/documents.js).
// Locally, with no ADMIN_PASSWORD set, the password is "dev-password" (the login page says so); in production a missing ADMIN_PASSWORD
// means nobody can log in.

const COOKIE = 'ds_session';
const HOURS = 12;
export const DEV_PASSWORD = 'dev-password';
const PASSWORD = process.env.ADMIN_PASSWORD || (IS_PROD ? '' : DEV_PASSWORD);
// The cookie signing key: SESSION_SECRET, or one derived from the password (changing the password then logs everyone out)
const SECRET = process.env.SESSION_SECRET || (PASSWORD ? sha256('docsign-session:' + PASSWORD) : '');

export const usingDevPassword = () => !process.env.ADMIN_PASSWORD && !IS_PROD;

export function checkPassword(given) {
  if (!PASSWORD || typeof given !== 'string') return false;
  return sameHash(sha256(given), sha256(PASSWORD));
}

export async function startSession() {
  const expires = Date.now() + HOURS * 3600 * 1000;
  const value = `${expires}.${hmac(SECRET, String(expires))}`;
  (await cookies()).set(COOKIE, value, { httpOnly: true, secure: IS_PROD, sameSite: 'lax', path: '/', maxAge: HOURS * 3600 });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  await connection(); // always decided per request, never at build time
  const value = (await cookies()).get(COOKIE)?.value || '';
  if (!SECRET) return false;
  const [expires, sig] = value.split('.');
  if (!expires || !sig || Number(expires) < Date.now()) return false;
  return sameHash(sig, hmac(SECRET, expires));
}

// Pages: send visitors who aren't logged in to the login page
export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/login');
}

// Route handlers that change something: logged in, and the request came from this site (a form on another site can't use the cookie)
export async function adminRequestError(request) {
  if (!(await sameOrigin(request))) return 'This request came from another site.';
  if (!(await isAdmin())) return 'Please log in again.';
  return null;
}

export async function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true; // same-origin form posts from older browsers send no Origin; the SameSite cookie still applies
  const host = (await headers()).get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// This app's address for links in emails: BASE_URL, or the host the current request came in on
export async function appUrl() {
  if (BASE_URL) return BASE_URL;
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000';
  const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

// The visitor's address and browser, for the audit trail
export async function clientInfo() {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown';
  return { ip, ua: (h.get('user-agent') || 'unknown').slice(0, 300) };
}

// A small in-memory limit on login attempts (per server instance): 8 tries per 10 minutes per address
const tries = new Map();
export function tooManyTries(ip) {
  const now = Date.now();
  const list = (tries.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  tries.set(ip, list);
  return list.length > 8;
}

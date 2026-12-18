import { NextResponse } from 'next/server';
import { checkPassword, clientInfo, sameOrigin, startSession, tooManyTries } from '@/lib/auth';

// The login form posts here; success sets the session cookie and opens the dashboard. 303 so the browser follows with a GET.
export async function POST(request) {
  const back = (e) => NextResponse.redirect(new URL(`/login?e=${e}`, request.url), 303);
  if (!(await sameOrigin(request))) return back('site');
  const { ip } = await clientInfo();
  if (tooManyTries(ip)) return back('slow');
  const form = await request.formData();
  if (!checkPassword(String(form.get('password') || ''))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return back('password');
  }
  await startSession();
  return NextResponse.redirect(new URL('/', request.url), 303);
}

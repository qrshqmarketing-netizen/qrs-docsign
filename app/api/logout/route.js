import { NextResponse } from 'next/server';
import { endSession, sameOrigin } from '@/lib/auth';

export async function POST(request) {
  if (await sameOrigin(request)) await endSession();
  return NextResponse.redirect(new URL('/login', request.url), 303);
}

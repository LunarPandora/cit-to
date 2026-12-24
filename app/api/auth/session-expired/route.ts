import { NextResponse } from 'next/server';

import { APP_ORIGIN } from '@/lib/env';
import { publicOrigin } from '@/lib/redirect';
import { SESSION_COOKIE, SESSION_HINT_COOKIE } from '@/lib/session-token';

export const dynamic = 'force-dynamic';

/**
 * Clears a session whose API token is no longer accepted, then sends the user
 * to the login page. Without clearing the cookie the login page sees a valid
 * session and redirects back to the dashboard, which loops forever.
 */
export function GET(request: Request) {
  const origin = publicOrigin(request.headers, APP_ORIGIN);
  const response = NextResponse.redirect(new URL('/login?expired=1', origin), {
    status: 307,
    headers: { 'Cache-Control': 'no-store' },
  });
  const clear = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
  response.cookies.set(SESSION_COOKIE, '', clear);
  response.cookies.set(SESSION_HINT_COOKIE, '', clear);
  return response;
}

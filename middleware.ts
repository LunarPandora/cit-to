import { NextResponse, type NextRequest } from 'next/server';

import { APP_ORIGIN } from '@/lib/env';
import { publicOrigin } from '@/lib/redirect';
import { SESSION_COOKIE, SESSION_HINT_COOKIE, openSession } from '@/lib/session-token';

export const config = {
  matcher: ['/dashboard/:path*', '/login'],
};

function clearHint(response: NextResponse): void {
  response.cookies.set(SESSION_HINT_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const hint = request.cookies.get(SESSION_HINT_COOKIE)?.value;
  const session = token ? await openSession(token) : null;

  if (session) return NextResponse.next();

  const isLogin = request.nextUrl.pathname === '/login';
  const loginQuery = new URLSearchParams(isLogin ? request.nextUrl.search : '');
  const alreadyExpired = loginQuery.get('expired') === '1';
  if (alreadyExpired) {
    const pass = NextResponse.next();
    if (hint) clearHint(pass);
    return pass;
  }

  // A dropped session cookie leaves the hint cookie behind, so the login page
  // can still tell the user their session ended.
  if (token || hint) loginQuery.set('expired', '1');
  if (!isLogin) {
    const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (next !== '/dashboard') loginQuery.set('next', next);
  }

  const query = loginQuery.toString();
  const loginPath = query ? `/login?${query}` : '/login';

  if (isLogin && !query) return NextResponse.next();

  const origin = publicOrigin(request.headers, APP_ORIGIN);
  const response = NextResponse.redirect(new URL(loginPath, origin), {
    status: 307,
    headers: { 'Cache-Control': 'no-store' },
  });
  if (hint) clearHint(response);
  return response;
}

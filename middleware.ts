import { NextResponse, type NextRequest } from 'next/server';

import { APP_ORIGIN } from '@/lib/env';
import { publicOrigin } from '@/lib/redirect';
import { SESSION_COOKIE, openSession } from '@/lib/session-token';

export const config = {
  matcher: ['/dashboard/:path*'],
};

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await openSession(token) : null;

  if (!session) {
    const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    const loginQuery = new URLSearchParams();
    if (next !== '/dashboard') loginQuery.set('next', next);
    if (token) loginQuery.set('expired', '1');
    const query = loginQuery.toString();
    const loginPath = query ? `/login?${query}` : '/login';
    const origin = publicOrigin(request.headers, APP_ORIGIN);
    return NextResponse.redirect(new URL(loginPath, origin), {
      status: 307,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return NextResponse.next();
}

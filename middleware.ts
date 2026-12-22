import { NextResponse, type NextRequest } from 'next/server';

import { SESSION_COOKIE, openSession } from '@/lib/session-token';

export const config = {
  matcher: ['/dashboard/:path*'],
};

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await openSession(token) : null;

  if (!session) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (next !== '/dashboard') loginUrl.searchParams.set('next', next);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

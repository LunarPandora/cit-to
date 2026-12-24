import { NextResponse, type NextRequest } from 'next/server';

import { refreshApiToken } from '@/lib/api';
import { APP_ORIGIN } from '@/lib/env';
import { publicOrigin } from '@/lib/redirect';
import {
  SESSION_COOKIE,
  SESSION_HINT_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  SESSION_RENEW_AFTER_SECONDS,
  openSession,
  sealSession,
  type SessionUser,
} from '@/lib/session-token';

export const config = {
  matcher: ['/dashboard/:path*', '/login'],
};

const RENEW_RETRY_GAP_MS = 2 * 60 * 1000;

const globalState = globalThis as unknown as {
  __citRenewGuard?: { key: string; at: number };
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

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

async function withRenewedSession(session: SessionUser): Promise<string | null> {
  // If the API is down, do not add a timeout to every dashboard request.
  const guard = globalState.__citRenewGuard;
  const key = `${session.sub}:${session.iat ?? 0}`;
  const now = Date.now();
  if (guard && guard.key === key && now - guard.at < RENEW_RETRY_GAP_MS) return null;
  globalState.__citRenewGuard = { key, at: now };

  const token = await refreshApiToken(session.apiToken!);
  if (!token) return null;
  return sealSession({ ...session, apiToken: token });
}

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const hint = request.cookies.get(SESSION_HINT_COOKIE)?.value;
  const session = token ? await openSession(token) : null;

  if (session) {
    const response = NextResponse.next();
    const issuedAt = session.iat;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const due =
      Boolean(session.apiToken) &&
      session.provider !== 'demo' &&
      typeof issuedAt === 'number' &&
      nowSeconds - issuedAt >= SESSION_RENEW_AFTER_SECONDS;

    if (due) {
      const sealed = await withRenewedSession(session);
      if (sealed) response.cookies.set(SESSION_COOKIE, sealed, cookieOptions());
    }
    return response;
  }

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

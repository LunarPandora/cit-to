import { NextResponse } from 'next/server';

import { APP_ORIGIN, GOOGLE_CLIENT_ID, googleMock, googleSsoConfigured } from '@/lib/env';
import { rateLimit } from '@/lib/rate-limit';
import { randomToken, sanitizeNext, sha256Base64Url } from '@/lib/redirect';

export const dynamic = 'force-dynamic';

const TEMP_COOKIE_MAX_AGE = 60 * 10;

export async function GET(request: Request) {
  const limited = rateLimit(request, 'auth:google', 60, 60);
  if (limited) return limited;

  if (!googleSsoConfigured) {
    return NextResponse.json(
      { error: 'Google sign-in is not configured on this deployment yet.' },
      { status: 503 },
    );
  }

  const requestUrl = new URL(request.url);
  const next = sanitizeNext(requestUrl.searchParams.get('next'));

  const state = randomToken(16);
  const verifier = randomToken(32);
  const challenge = await sha256Base64Url(verifier);

  const authorizeUrl = googleMock
    ? new URL(`${APP_ORIGIN}/mock-google?state=${encodeURIComponent(state)}`)
    : new URL('https://accounts.google.com/o/oauth2/v2/auth');

  if (!googleMock) {
    authorizeUrl.searchParams.set('client_id', GOOGLE_CLIENT_ID);
    authorizeUrl.searchParams.set('redirect_uri', `${APP_ORIGIN}/api/auth/google/callback`);
    authorizeUrl.searchParams.set('response_type', 'code');
    authorizeUrl.searchParams.set('scope', 'openid email profile');
    authorizeUrl.searchParams.set('state', state);
    authorizeUrl.searchParams.set('code_challenge', challenge);
    authorizeUrl.searchParams.set('code_challenge_method', 'S256');
    authorizeUrl.searchParams.set('prompt', 'select_account');
  }

  const response = NextResponse.redirect(authorizeUrl);
  const secure = process.env.NODE_ENV === 'production';

  response.cookies.set('cit_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: TEMP_COOKIE_MAX_AGE,
  });
  response.cookies.set('cit_oauth_verifier', verifier, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: TEMP_COOKIE_MAX_AGE,
  });
  response.cookies.set('cit_oauth_next', next, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: TEMP_COOKIE_MAX_AGE,
  });

  return response;
}

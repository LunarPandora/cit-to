import { NextResponse } from 'next/server';

import { AccessError } from './access';
import { ApiError } from './api';
import { AliasError, UnauthorizedError } from './repo/types';

export function jsonError(error: unknown): NextResponse {
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof AliasError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof AccessError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error('[cit.to]', error);
  return NextResponse.json({ error: 'Something went wrong on our side.' }, { status: 500 });
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('host');
  try {
    return !host || new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function noOriginResponse(): NextResponse {
  return NextResponse.json({ error: 'Request blocked: origin mismatch.' }, { status: 403 });
}

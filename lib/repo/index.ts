import { isDemoSource } from '../env';
import type { SessionUser } from '../session-token';
import { httpRepository } from './http';
import { memoryRepository } from './memory';
import { UnauthorizedError, type AliasRepository } from './types';

export async function getRepository(session: SessionUser): Promise<AliasRepository> {
  if (isDemoSource) return memoryRepository();
  if (!session.apiToken) {
    throw new UnauthorizedError(
      'This account has no API access yet. Sign in with email and password, or ask IT to enable Google sign-in on the API.',
    );
  }
  return httpRepository(session.apiToken);
}

/**
 * The redirect route has no session. Demo mode serves that from memory; in API
 * mode the API is the resolver and the counter, so there is nothing to hand back.
 */
export function publicRepository(): AliasRepository | null {
  return isDemoSource ? memoryRepository() : null;
}

export * from './types';

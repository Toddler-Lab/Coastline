import { cache } from 'react';
import { cookies } from 'next/headers';
import type { SessionUser } from '@coastline/api-contracts';
import { DEMO_COOKIE, SESSION_COOKIE } from './api';
import { serverApi } from './server-api';

export interface Viewer {
  userId: string;
  user: SessionUser | null;
  authMethod: 'session' | 'demo' | null;
}

/** Cached per request: layouts and pages share one `/session` call. */
export const getViewer = cache(async function getViewer(): Promise<Viewer> {
  const store = await cookies();
  const hasSession = Boolean(store.get(SESSION_COOKIE)?.value);
  const demoUserId = store.get(DEMO_COOKIE)?.value ?? '';

  if (!hasSession && !demoUserId) {
    return { userId: '', user: null, authMethod: null };
  }

  try {
    const user = await serverApi<SessionUser>('/session', hasSession ? '' : demoUserId);
    return {
      userId: user.id,
      user,
      authMethod: hasSession ? 'session' : 'demo',
    };
  } catch {
    return { userId: '', user: null, authMethod: null };
  }
});

/**
 * Dev-only persona directory. Returns an empty list when demo auth is disabled
 * or the API is offline.
 */
export async function getDemoUsers(): Promise<SessionUser[]> {
  try {
    return await serverApi<SessionUser[]>('/demo/users');
  } catch {
    return [];
  }
}

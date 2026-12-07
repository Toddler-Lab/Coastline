import { cookies } from 'next/headers';
import { DEMO_COOKIE, parseApiResponse, serverApiUrl, SESSION_COOKIE } from './api';

/**
 * Server-side fetch straight to the API.
 * Forwards `coastline_session` cookie when present; otherwise uses `coastline_demo_user`
 * (or the explicit `userId` argument when provided).
 */
export async function serverApi<T>(
  path: string,
  userId?: string,
  init: RequestInit = {},
): Promise<T> {
  let sessionCookie = '';
  let demoCookie = '';
  try {
    const store = await cookies();
    sessionCookie = store.get(SESSION_COOKIE)?.value ?? '';
    demoCookie = store.get(DEMO_COOKIE)?.value ?? '';
  } catch {
    // Outside Next.js request context (e.g. unit tests)
  }

  const headers: Record<string, string> = {
    accept: 'application/json',
    ...(init.body ? { 'content-type': 'application/json' } : {}),
  };

  if (sessionCookie) {
    headers.cookie = `${SESSION_COOKIE}=${encodeURIComponent(sessionCookie)}`;
  } else {
    const demoId = demoCookie || userId || '';
    if (demoId) {
      headers['x-demo-user-id'] = demoId;
    }
  }

  const response = await fetch(serverApiUrl(path), {
    ...init,
    cache: 'no-store',
    headers: {
      ...headers,
      ...init.headers,
    },
  });
  return parseApiResponse<T>(response);
}

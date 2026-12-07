import type { Response } from 'express';

export const SESSION_COOKIE = 'coastline_session';
export const CSRF_COOKIE = 'coastline_csrf';
export const SESSION_ABSOLUTE_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const SESSION_IDLE_SECONDS = 7 * 24 * 60 * 60; // 7 days

export function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawValue);
    } catch {
      result[key] = rawValue;
    }
  }
  return result;
}

export function setAuthCookies(
  res: Response,
  rawToken: string,
  csrfToken: string,
  isSecure: boolean,
  maxAgeSeconds = SESSION_ABSOLUTE_SECONDS,
): void {
  res.cookie(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    maxAge: maxAgeSeconds * 1000,
  });
  res.cookie(CSRF_COOKIE, csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    maxAge: maxAgeSeconds * 1000,
  });
}

export function clearAuthCookies(res: Response, isSecure: boolean): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
  });
  res.clearCookie(CSRF_COOKIE, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
  });
}

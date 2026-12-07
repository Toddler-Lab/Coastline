import { NextResponse, type NextRequest } from 'next/server';

/** Visitors start as Guest until they sign in or pick a local demo persona. */
export function proxy(_request: NextRequest): NextResponse {
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|maplibre-gl-worker.mjs).*)'],
};

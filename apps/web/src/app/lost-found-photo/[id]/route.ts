import { cookies } from 'next/headers';
import { DEFAULT_DEMO_USER, DEMO_COOKIE } from '@/lib/api';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIZES = new Set(['thumb', 'medium', 'full']);

/**
 * Private lost-and-found photos for staff screens. An `<img>` cannot send the
 * demo identity header, so this route forwards the session cookie as that
 * header. The API still decides access (desk of the item's destination, admin,
 * or the uploader); nothing here widens it, and responses are never cached.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response('Not found', { status: 404 });
  const size = new URL(request.url).searchParams.get('size');
  const store = await cookies();
  const userId = store.get(DEMO_COOKIE)?.value || DEFAULT_DEMO_USER;
  const base = (process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001').replace(/\/$/, '');
  const upstream = await fetch(
    `${base}/api/v1/media/${id}${size && SIZES.has(size) ? `?size=${size}` : ''}`,
    { headers: { 'x-demo-user-id': userId }, cache: 'no-store' },
  );
  if (!upstream.ok || !upstream.body) {
    return new Response(null, { status: upstream.status === 200 ? 502 : upstream.status });
  }
  return new Response(upstream.body, {
    status: 200,
    headers: {
      'content-type': upstream.headers.get('content-type') ?? 'image/webp',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

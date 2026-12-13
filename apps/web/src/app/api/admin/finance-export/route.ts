import { cookies } from 'next/headers';
import { DEFAULT_DEMO_USER, DEMO_COOKIE } from '@/lib/api';

export async function GET(request: Request): Promise<Response> {
  const store = await cookies();
  const userId = store.get(DEMO_COOKIE)?.value || DEFAULT_DEMO_USER;
  const url = new URL(request.url);
  const params = new URLSearchParams();
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  if (from) params.set('from', from);
  if (to) params.set('to', to);

  const base = (process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001').replace(/\/$/, '');
  const qs = params.toString();
  const cookieHeader = request.headers.get('cookie');
  const headers: Record<string, string> = {};
  if (cookieHeader) {
    headers.cookie = cookieHeader;
  }
  if (store.get(DEMO_COOKIE)?.value || process.env.APP_ENV !== 'production') {
    headers['x-demo-user-id'] = userId;
  }

  const upstream = await fetch(`${base}/api/v1/admin/reports/export.csv${qs ? `?${qs}` : ''}`, {
    cache: 'no-store',
    headers,
  });

  const body = await upstream.text();
  if (!upstream.ok) {
    return new Response(body, {
      status: upstream.status,
      headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
    });
  }

  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="coastline-finance-report.csv"',
    },
  });
}

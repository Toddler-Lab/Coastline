import type { BeachPointSummary } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { dhakaDateKey, isDateKey } from '@/lib/format';

/** Sunbed search, for a code that no longer resolves or while the API is unreachable. */
const FALLBACK = '/search?type=sunbeds';

function redirectTo(location: string, status: 307 | 308): Response {
  return new Response(null, { status, headers: { Location: location } });
}

/**
 * `/sunbeds/[beachPoint]` (v2) resolves the beach point's destination and spot, then redirects to
 * the one sunbed picker at `/d/[d]/sunbeds?spot=[s]` (design.md §6.2), keeping the date.
 *
 * A route handler rather than a page: visitor pages stream behind `loading.tsx`, which would turn
 * `permanentRedirect()` into a client-side redirect with a 200, and old links need a real 308.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ beachPoint: string }> },
): Promise<Response> {
  const code = (await params).beachPoint.toUpperCase();
  const dateParam = new URL(request.url).searchParams.get('date');
  const date = dateParam && isDateKey(dateParam) ? dateParam : undefined;

  let points: BeachPointSummary[];
  try {
    // Codes do not change by date; the API only accepts dates a week ahead, and an old link may
    // carry any date, which the picker then handles.
    points = await serverApi<BeachPointSummary[]>(`/beach-points?date=${dhakaDateKey()}`);
  } catch {
    return redirectTo(FALLBACK, 307);
  }

  const point = points.find((p) => p.code.toUpperCase() === code);
  if (!point) return redirectTo(FALLBACK, 307);
  const target = new URLSearchParams({ spot: point.spotSlug });
  if (date) target.set('date', date);
  return redirectTo(`/d/${point.destinationSlug}/sunbeds?${target.toString()}`, 308);
}

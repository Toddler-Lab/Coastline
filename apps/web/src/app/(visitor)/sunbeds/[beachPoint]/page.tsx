import { notFound, permanentRedirect } from 'next/navigation';
import type { BeachPointSummary } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { dhakaDateKey, isDateKey } from '@/lib/format';
import { ErrorState } from '@/components/ui/feedback-states';
import { Container } from '@/components/ui/container';
import { apiErrorMessage } from '@/lib/places-server';

/**
 * `/sunbeds/[beachPoint]` (v2) resolves the beach point's destination and spot, then redirects to
 * the one sunbed picker at `/d/[d]/sunbeds?spot=[s]` (design.md §6.2), keeping the date.
 */
export default async function LegacySunbedPointRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ beachPoint: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const code = (await params).beachPoint.toUpperCase();
  const query = await searchParams;
  const date = typeof query.date === 'string' && isDateKey(query.date) ? query.date : undefined;
  const viewer = await getViewer();

  let points: BeachPointSummary[];
  try {
    points = await serverApi<BeachPointSummary[]>(
      `/beach-points?date=${date ?? dhakaDateKey()}`,
      viewer.userId,
    );
  } catch (error) {
    return (
      <Container className="max-w-xl py-6">
        <ErrorState
          title="Sunbeds could not be loaded"
          message={apiErrorMessage(error)}
          retryHref={`/sunbeds/${code.toLowerCase()}`}
        />
      </Container>
    );
  }

  const point = points.find((p) => p.code.toUpperCase() === code);
  if (!point) notFound();
  const target = new URLSearchParams({ spot: point.spotSlug });
  if (date) target.set('date', date);
  permanentRedirect(`/d/${point.destinationSlug}/sunbeds?${target.toString()}`);
}

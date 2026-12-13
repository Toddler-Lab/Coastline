import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { DiningVenueDetail, HotelDetailDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, isNotFound } from '@/lib/places-server';
import { listingHref, parseListingId } from '@/lib/places';
import { dhakaDateKey } from '@/lib/format';
import { getI18n } from '@/lib/i18n-server';
import { withPlannerReturnQuery } from '@/components/planner/planner-session';
import { ErrorState } from '@/components/ui/feedback-states';
import { StayFlow } from '@/components/flows/stay-flow';
import { TableFlow } from '@/components/flows/table-flow';
import { FoodOrderFlow } from '@/components/flows/food-order-flow';
import { isFromPlanner, PlannerReturnBar } from '../planner-return-bar';
import { getPlannerReturnRoute } from '@/components/planner/planner-session';

export const metadata: Metadata = { title: 'Book' };

type Params = { listing: string };
type Search = Record<string, string | string[] | undefined>;

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<Search>;
}) {
  const id = (await params).listing;
  const query = await searchParams;
  const fromPlan = isFromPlanner(query);
  const planRoute = getPlannerReturnRoute(query);
  const ref = parseListingId(id);
  if (!ref) notFound();
  if (ref.kind === 'activity') {
    redirect(fromPlan ? withPlannerReturnQuery(listingHref(id)) : listingHref(id));
  }
  const [viewer, { lang }] = await Promise.all([getViewer(), getI18n()]);
  const today = dhakaDateKey();
  const backHref = listingHref(id);

  let listing: { hotel: HotelDetailDto } | { venue: DiningVenueDetail };
  try {
    listing =
      ref.kind === 'hotel'
        ? {
            hotel: await serverApi<HotelDetailDto>(
              `/hotels/${encodeURIComponent(ref.slug)}`,
              viewer.userId,
            ),
          }
        : {
            venue: await serverApi<DiningVenueDetail>(
              `/dining/venues/${encodeURIComponent(ref.code)}`,
              viewer.userId,
            ),
          };
  } catch (error) {
    if (isNotFound(error)) notFound();
    return (
      <>
        {fromPlan ? <PlannerReturnBar lang={lang} routeCode={planRoute} /> : null}
        <div className="page py-10">
          <ErrorState
            title="Booking could not start"
            message={apiErrorMessage(error)}
            retryHref={fromPlan ? withPlannerReturnQuery(`${backHref}/book`) : `${backHref}/book`}
          />
        </div>
      </>
    );
  }

  if ('hotel' in listing) {
    const room = typeof query.room === 'string' ? query.room : undefined;
    return (
      <>
        {fromPlan ? <PlannerReturnBar lang={lang} routeCode={planRoute} /> : null}
        <StayFlow hotel={listing.hotel} today={today} backHref={backHref} initialRoomId={room} />
      </>
    );
  }
  const { venue } = listing;
  if (query.mode === 'table' && venue.reservationsEnabled) {
    return (
      <>
        {fromPlan ? <PlannerReturnBar lang={lang} routeCode={planRoute} /> : null}
        <TableFlow venue={venue} today={today} backHref={backHref} />
      </>
    );
  }
  const initialReservationId =
    typeof query.reservation === 'string' ? query.reservation : undefined;
  if (venue.deliveryEnabled || venue.reservationsEnabled) {
    return (
      <>
        {fromPlan ? <PlannerReturnBar lang={lang} routeCode={planRoute} /> : null}
        <FoodOrderFlow
          venue={venue}
          backHref={backHref}
          initialReservationId={initialReservationId}
        />
      </>
    );
  }
  notFound();
}

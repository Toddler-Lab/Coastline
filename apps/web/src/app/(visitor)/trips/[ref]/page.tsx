import { NavLink } from '@/components/ui/progress-line';
import { OfflineTickets } from '@/components/trips/offline-tickets';
import { PhotoJobPanel } from '@/components/trips/photo-job-panel';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Flag, MapPin, Navigation } from '@/components/ui/icons';
import type {
  BeachPointSummary,
  FoodOrderDto,
  OfferingBookingDto,
  OrderDto,
  PaymentDto,
  PhotoJobDto,
  ReviewEligibilityDto,
  ReservationDto,
  RideJobDto,
  TicketDto,
} from '@coastline/api-contracts';
import { CANCEL_CUTOFF_MINUTES, RESERVATION_CANCEL_CUTOFF_MINUTES } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, isNotFound } from '@/lib/places-server';
import {
  foodOrderToTrip,
  offeringBookingToTrip,
  orderToTrip,
  photoJobToTrip,
  reservationToTrip,
  rideJobToTrip,
  tripRefKind,
  type TripItem,
} from '@/lib/trips';
import { foodOrderTimeline } from '@/lib/dining/delivery';
import { paymentTypeLabel } from '@/lib/booking';
import {
  activityListingId,
  hotelListingId,
  listingHref,
  spotHref,
  sunbedPickerHref,
  venueListingId,
} from '@/lib/places';
import { SERVICES } from '@/lib/services';
import { formatDateTime, formatIsoTime, formatMoney } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { Card, DetailRows } from '@/components/ui/display';
import { ErrorState } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import {
  AutoRefresh,
  CancelBooking,
  PrintButton,
  ProgressSteps,
  TicketQr,
} from '@/components/trips/trip-sections';
import { JobCheckoutButton } from '@/components/flows/job-checkout-button';
import { TripReview } from '@/components/reviews/trip-review';

type Params = { ref: string };

type Loaded =
  | { kind: 'order'; order: OrderDto; trip: TripItem; place?: BeachPointSummary }
  | { kind: 'reservation'; reservation: ReservationDto; trip: TripItem }
  | { kind: 'food'; food: FoodOrderDto; trip: TripItem }
  | { kind: 'photo'; job: PhotoJobDto; trip: TripItem }
  | { kind: 'activity'; booking: OfferingBookingDto; trip: TripItem }
  | { kind: 'ride'; ride: RideJobDto; trip: TripItem };

async function load(ref: string): Promise<Loaded | { error: string } | null> {
  const kind = tripRefKind(ref);
  if (!kind) return null;
  const viewer = await getViewer();
  const path = encodeURIComponent(ref.toUpperCase());
  try {
    if (kind === 'order') {
      const order = await serverApi<OrderDto>(`/orders/${path}`, viewer.userId);
      let place: BeachPointSummary | undefined;
      const code = order.items[0]?.beachPointCode;
      if (code) {
        const points = await serverApi<BeachPointSummary[]>('/beach-points', viewer.userId).catch(
          () => [],
        );
        place = points.find((point) => point.code === code);
      }
      return { kind, order, trip: orderToTrip(order), place };
    }
    if (kind === 'reservation') {
      const reservation = await serverApi<ReservationDto>(
        `/dining/reservations/${path}`,
        viewer.userId,
      );
      return { kind, reservation, trip: reservationToTrip(reservation) };
    }
    if (kind === 'photo') {
      const job = await serverApi<PhotoJobDto>(`/photo-jobs/${path}`, viewer.userId);
      return { kind, job, trip: photoJobToTrip(job) };
    }
    if (kind === 'activity') {
      const booking = await serverApi<OfferingBookingDto>(`/bookings/${path}`, viewer.userId);
      return { kind, booking, trip: offeringBookingToTrip(booking) };
    }
    if (kind === 'ride') {
      // Rides list the caller's own jobs only; there is no single-job read.
      const rides = await serverApi<RideJobDto[]>('/rides/jobs/me', viewer.userId);
      const ride = rides.find((item) => item.publicRef.toUpperCase() === ref.toUpperCase());
      return ride ? { kind, ride, trip: rideJobToTrip(ride) } : null;
    }
    const food = await serverApi<FoodOrderDto>(`/dining/food-orders/${path}`, viewer.userId);
    return { kind, food, trip: foodOrderToTrip(food) };
  } catch (error) {
    if (isNotFound(error)) return null;
    return { error: apiErrorMessage(error) };
  }
}

/** Review eligibility: every booking type is reviewed through the shared review system. */
async function loadReview(ref: string): Promise<ReviewEligibilityDto | null> {
  if (!tripRefKind(ref)) return null;
  const viewer = await getViewer();
  return serverApi<ReviewEligibilityDto>(
    `/reviews/bookings/${encodeURIComponent(ref.toUpperCase())}`,
    viewer.userId,
  ).catch(() => null);
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  return { title: `Ticket ${decodeURIComponent((await params).ref).toUpperCase()}` };
}

function Receipt({ payments }: { payments: PaymentDto[] }) {
  if (payments.length === 0)
    return <p className="text-body-sm text-muted">Nothing has been paid for this booking.</p>;
  return (
    <ul className="divide-y divide-line">
      {payments.map((payment) => (
        <li key={payment.id} className="flex items-start justify-between gap-4 py-3">
          <div>
            <p className="text-label">
              {paymentTypeLabel(payment.type)} · {payment.purpose} · {payment.status}
            </p>
            <p className="text-body-sm text-muted">{formatDateTime(payment.createdAt)}</p>
            <p className="text-caption text-muted">
              Provider <span className="font-mono">{payment.provider}</span>
              {payment.externalRef ? (
                <>
                  {' '}
                  · <span className="font-mono">{payment.externalRef}</span>
                </>
              ) : null}
            </p>
          </div>
          <p className="tabular whitespace-nowrap text-body">
            {payment.type === 'REFUND' ? '−' : ''}
            {formatMoney(payment.amountMinor, payment.currency)}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default async function TripPage({ params }: { params: Promise<Params> }) {
  const ref = decodeURIComponent((await params).ref).toUpperCase();
  const [data, review] = await Promise.all([load(ref), loadReview(ref)]);
  if (!data) notFound();
  if ('error' in data) {
    return (
      <div className="page max-w-3xl py-10">
        <OfflineTickets failed ticketRef={ref}>
          <ErrorState
            title="This ticket could not be loaded"
            message={data.error}
            retryHref={`/trips/${ref}`}
            reference={ref}
          />
        </OfflineTickets>
      </div>
    );
  }

  const { trip } = data;
  const bookingStatus =
    data.kind === 'order'
      ? data.order.status
      : data.kind === 'reservation'
        ? data.reservation.status
        : data.kind === 'food'
          ? data.food.status
          : data.kind === 'photo'
            ? data.job.status
            : data.kind === 'activity'
              ? data.booking.status
              : data.ride.status;
  const meta = SERVICES[trip.service];
  const Icon = meta.icon;

  let ticket: TicketDto | null = null;
  let payments: PaymentDto[] = [];
  let rows: Array<{ label: string; value: React.ReactNode }> = [];
  let cancel: React.ReactNode = null;
  let placeHref: string | null = null;
  let directions: string | null = null;
  let extra: React.ReactNode = null;

  if (data.kind === 'order') {
    const { order } = data;
    ticket = order.ticket;
    payments = order.payments;
    const hotel = order.hotelBookings?.[0];
    if (hotel) {
      rows = [
        { label: 'Room', value: `${hotel.roomTypeName} · room ${hotel.roomNumber}` },
        { label: 'Dates', value: trip.timeLabel },
        { label: 'Guests', value: hotel.guestsCount },
      ];
      placeHref = listingHref(hotelListingId({ slug: hotel.hotelSlug }));
    } else {
      rows = [
        {
          label: 'Beds',
          value: [...new Set(order.items.map((item) => item.sunbedCode))].join(', '),
        },
        { label: 'Time', value: trip.timeLabel },
        ...(order.items.some((item) => item.checkedInAt)
          ? [
              {
                label: 'Checked in',
                value: formatDateTime(order.items.find((item) => item.checkedInAt)!.checkedInAt!),
              },
            ]
          : []),
      ];
      if (data.place) {
        placeHref = spotHref(data.place.destinationSlug, data.place.spotSlug);
        directions = `https://www.google.com/maps/dir/?api=1&destination=${data.place.latitude},${data.place.longitude}`;
      } else if (order.items[0]) {
        placeHref = sunbedPickerHref({ code: order.items[0].beachPointCode });
      }
    }
    if (order.canCancel) {
      cancel = (
        <CancelBooking
          path={`/orders/${encodeURIComponent(order.publicRef)}/cancel`}
          label="Cancel booking"
          result={`${hotel ? 'The room' : 'Your beds'} will be released and ${formatMoney(order.totalMinor, order.currency)} refunded to the original payment.`}
          deadline={`Free cancellation until ${CANCEL_CUTOFF_MINUTES} minutes before the start.`}
        />
      );
    }
  } else if (data.kind === 'activity') {
    const { booking } = data;
    ticket = booking.ticket;
    payments = booking.payments;
    rows = [
      { label: 'Activity', value: booking.listingTitle },
      { label: 'Operator', value: booking.providerName },
      { label: 'Schedule', value: trip.timeLabel },
      ...booking.lines.map((line) => ({
        label: `${line.quantity} × ${line.nameSnapshot}`,
        value: formatMoney(line.lineTotalMinor, booking.currency),
      })),
      ...(booking.checkedInAt
        ? [{ label: 'Checked in', value: formatDateTime(booking.checkedInAt) }]
        : []),
    ];
    placeHref = listingHref(activityListingId(booking.listingSlug));
    const startsAtMs = booking.lines[0]?.startsAt ? Date.parse(booking.lines[0].startsAt) : null;
    if (booking.status === 'CONFIRMED' && (startsAtMs === null || startsAtMs > Date.now())) {
      const policy = booking.cancellationPolicy;
      cancel = (
        <CancelBooking
          path={`/bookings/${encodeURIComponent(booking.publicRef)}/cancel`}
          label="Cancel booking"
          result={`Your slot is released and refunded per the operator policy (${policy.freeUntilHours}h full refund, ${policy.lateRefundPercent}% inside window).`}
          deadline={`Free cancellation until ${policy.freeUntilHours} hours before the start time.`}
        />
      );
    }
  } else if (data.kind === 'photo') {
    const { job } = data;
    const checkout =
      job.status === 'PENDING_PAYMENT' ||
      (job.status === 'DELIVERED' &&
        job.selectedCount !== null &&
        (job.finalTotalMinor ?? 0) > job.depositMinor) ? (
        <JobCheckoutButton
          kind="photo"
          jobRef={job.publicRef}
          title={job.status === 'PENDING_PAYMENT' ? 'Photography deposit' : 'Photography balance'}
          amountMinor={
            job.status === 'PENDING_PAYMENT'
              ? job.depositMinor
              : Math.max(0, (job.finalTotalMinor ?? 0) - job.depositMinor)
          }
          when={`${job.shootDate} · ${job.timeSlot}`}
        />
      ) : null;
    extra = (
      <>
        {checkout}
        <PhotoJobPanel job={job} />
      </>
    );
    ticket = job.ticket ?? null;
    payments = job.payments as unknown as PaymentDto[];
    rows = [
      { label: 'Photographer', value: job.photographerName },
      { label: 'Shoot', value: `${job.shootDate} · ${job.timeSlot}` },
      { label: 'Deposit paid', value: formatMoney(job.depositMinor, job.currency) },
      {
        label: job.finalTotalMinor !== null ? 'Final total' : 'Estimated total',
        value: formatMoney(job.finalTotalMinor ?? job.estimatedTotalMinor, job.currency),
      },
      ...(job.deliveredCount !== null
        ? [{ label: 'Delivered previews', value: `${job.deliveredCount} photos` }]
        : []),
      ...(job.deliveryLink
        ? [
            {
              label: 'Gallery link',
              value: (
                <a
                  href={job.deliveryLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                >
                  Open gallery
                </a>
              ),
            },
          ]
        : []),
    ];
    placeHref = '/search?type=photographers';
  } else if (data.kind === 'reservation') {
    const { reservation } = data;
    ticket = reservation.ticket;
    payments = reservation.payments;
    rows = [
      { label: 'Table', value: reservation.table.code },
      { label: 'Time', value: trip.timeLabel },
      { label: 'Guests', value: reservation.partySize },
      {
        label: 'Deposit',
        value:
          reservation.depositMinor > 0
            ? formatMoney(reservation.depositMinor, reservation.currency)
            : 'No deposit (pay at venue)',
      },
      ...(reservation.note ? [{ label: 'Note', value: reservation.note }] : []),
    ];
    placeHref = listingHref(venueListingId(reservation.venue));
    const canOrderFood =
      (reservation.status === 'CONFIRMED' || reservation.status === 'CHECKED_IN') &&
      new Date(reservation.endAt).getTime() > Date.now();
    if (canOrderFood) {
      extra = (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-title-sm">Order food to your table</p>
            <p className="text-body-sm text-muted">
              Send your meal order straight to Table {reservation.table.code} at{' '}
              {reservation.venue.name}.
            </p>
          </div>
          <NavLink pendingStyle="button"
            href={`${placeHref}/book?mode=order&reservation=${encodeURIComponent(reservation.id)}`}
            className={buttonClass('primary')}
          >
            Order food to Table {reservation.table.code}
          </NavLink>
        </Card>
      );
    }
    if (reservation.canCancel) {
      cancel = (
        <CancelBooking
          path={`/dining/reservations/${encodeURIComponent(reservation.publicRef)}/cancel`}
          label="Cancel reservation"
          result={
            reservation.depositMinor > 0
              ? `The table is released and the ${formatMoney(reservation.depositMinor, reservation.currency)} deposit refunded.`
              : 'The table is released.'
          }
          deadline={`Free cancellation until ${RESERVATION_CANCEL_CUTOFF_MINUTES} minutes before your table time.`}
        />
      );
    }
  } else if (data.kind === 'ride') {
    const { ride } = data;
    if (ride.status === 'PENDING_DEPOSIT' || ride.status === 'COMPLETED') {
      extra = (
        <JobCheckoutButton
          kind="ride"
          jobRef={ride.publicRef}
          title={ride.status === 'PENDING_DEPOSIT' ? 'Ride deposit' : 'Ride balance'}
          amountMinor={
            ride.status === 'PENDING_DEPOSIT' ? ride.depositMinor : (ride.balanceMinor ?? 0)
          }
          when={`${ride.rideDate} · ${ride.timeWindow}`}
        />
      );
    }
    ticket = ride.ticket ?? null;
    payments = ride.payments ?? [];
    rows = [
      { label: 'Driver', value: ride.providerName },
      { label: 'Vehicle', value: ride.vehicleLabel },
      { label: 'Route', value: `${ride.pickupPoint} → ${ride.dropoffPoint}` },
      { label: 'When', value: trip.timeLabel },
      { label: 'Deposit paid', value: formatMoney(ride.depositPaidMinor, ride.currency) },
      {
        label: ride.finalTotalMinor !== null ? 'Final fare' : 'Estimated fare',
        value: formatMoney(ride.finalTotalMinor ?? ride.estimatedTotalMinor, ride.currency),
      },
    ];
    placeHref = '/search?type=rides';
  } else {
    const { food } = data;
    payments = food.payments;
    rows = [
      {
        label: food.delivery.target === 'TABLE' ? 'Table' : 'Deliver to',
        value:
          food.delivery.target === 'TABLE'
            ? `Table ${food.delivery.tableCode ?? ''}${food.delivery.reservationRef ? ` (${food.delivery.reservationRef})` : ''}`
            : `Sunbed ${food.delivery.sunbedCode ?? ''}, ${food.delivery.beachPointName ?? ''}`,
      },
      ...food.lines.map((line) => ({
        label: `${line.quantity} × ${line.name}`,
        value: formatMoney(line.totalMinor, food.currency),
      })),
      { label: 'Total', value: formatMoney(food.totalMinor, food.currency) },
      ...(food.note ? [{ label: 'Note', value: food.note }] : []),
    ];
    placeHref = listingHref(venueListingId(food.venue));
    const steps = foodOrderTimeline(food).map((step) => ({
      label: step.label,
      at: step.at ? formatIsoTime(step.at) : null,
      state: step.state,
    }));
    extra = (
      <Card className="p-5">
        <h2 className="mb-4 text-title-sm">Order progress</h2>
        <ProgressSteps steps={steps} />
        {trip.live ? <AutoRefresh /> : null}
      </Card>
    );
    if (food.canCancel) {
      cancel = (
        <CancelBooking
          path={`/dining/food-orders/${encodeURIComponent(food.publicRef)}/cancel`}
          label="Cancel order"
          result={`The kitchen will not start it and ${formatMoney(food.totalMinor, food.currency)} is refunded.`}
          deadline="You can cancel until the kitchen starts preparing."
        />
      );
    }
  }

  return (
    <div className="page max-w-3xl pb-20">
      <OfflineTickets
        tickets={[
          {
            trip,
            ticket,
            payments,
            status: bookingStatus,
          },
        ]}
        ticketRef={ref}
      >
        <PageHeader
          title="Digital Boarding Pass"
          subtitle={`${meta.label} · Reference ${trip.ref}`}
          backHref="/trips"
          backLabel="Back to Trips"
          className="no-print lg:pt-6"
        />
        <div className="space-y-5">
          {/* 2026 Boarding Pass Card */}
          <div className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-xl">
            {/* Airline-style pass header */}
            <div className="flex items-center justify-between border-b border-line bg-surface-alt/60 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted">
                    Coastline Pass · {meta.label}
                  </span>
                  <p className="font-mono text-xs font-bold text-fg">{trip.ref}</p>
                </div>
              </div>
              <StatusBadge tone={trip.status.tone} label={trip.status.label} />
            </div>

            {/* Main title & subtitle */}
            <div className="p-6">
              <h1 className="text-2xl font-extrabold text-fg">{trip.title}</h1>
              <p className="mt-1 text-sm text-muted">{trip.subtitle}</p>
            </div>

            {/* QR Code Section with Tear Line */}
            {ticket && trip.phase !== 'CANCELLED' ? (
              <div className="relative border-y border-dashed border-line bg-surface-alt/40 px-6 py-8">
                {/* Left and Right Notches */}
                <div className="absolute -left-3 top-1/2 size-6 -translate-y-1/2 rounded-full border border-line bg-bg shadow-inner" />
                <div className="absolute -right-3 top-1/2 size-6 -translate-y-1/2 rounded-full border border-line bg-bg shadow-inner" />

                <div className="mx-auto max-w-xs text-center">
                  <div className="inline-block rounded-lg bg-surface p-4 shadow-1 ring-1 ring-line">
                    <TicketQr payload={ticket.payload} code={ticket.code} />
                  </div>
                  <p className="mt-3 text-xs font-medium text-muted">
                    Present this QR code to the on-site attendant for check-in.
                  </p>
                  {ticket.code ? (
                    <p className="mt-1.5 font-mono text-xs tracking-wider text-fg bg-surface inline-block px-3 py-1 rounded-full border border-line">
                      PASS CODE: <span className="font-bold">{ticket.code}</span>
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="border-b border-line px-6 py-3">
                <p className="text-xs text-muted">
                  Reference ID: <span className="font-mono font-bold text-fg">{trip.ref}</span>
                </p>
              </div>
            )}

            {/* Details breakdown */}
            <div className="p-6">
              <DetailRows rows={rows} />
            </div>
          </div>

          {extra}

          <div className="no-print grid gap-2.5 sm:grid-cols-2">
            {placeHref ? (
              <NavLink pendingStyle="button"
                href={placeHref}
                className={buttonClass('secondary', 'md', 'w-full justify-center rounded-xl')}
              >
                <MapPin aria-hidden className="size-4 mr-2" /> View place
              </NavLink>
            ) : null}
            {directions ? (
              <a
                href={directions}
                target="_blank"
                rel="noreferrer"
                className={buttonClass('secondary', 'md', 'w-full justify-center rounded-xl')}
              >
                <Navigation aria-hidden className="size-4 mr-2" /> Directions
              </a>
            ) : null}
            {ticket ? <PrintButton /> : null}
            <NavLink pendingStyle="button"
              href={`/help/complaints/new?ref=${encodeURIComponent(trip.ref)}`}
              className={buttonClass(
                'text',
                'md',
                'w-full justify-center text-muted hover:text-fg',
              )}
            >
              <Flag aria-hidden className="size-4 mr-2" /> Report a problem
            </NavLink>
          </div>

          <Card className="rounded-2xl p-6 shadow-sm">
            <h2 className="text-base font-bold text-fg">Payment & Receipts</h2>
            <div className="mt-2">
              <Receipt payments={payments} />
            </div>
          </Card>

          {review ? (
            <div className="no-print">
              <TripReview eligibility={review} />
            </div>
          ) : null}

          {cancel ? <div className="no-print">{cancel}</div> : null}
        </div>
      </OfflineTickets>
    </div>
  );
}

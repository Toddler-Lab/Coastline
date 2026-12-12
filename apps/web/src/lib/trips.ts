import type {
  FoodOrderDto,
  OfferingBookingDto,
  OrderDto,
  OrderPhase,
  PhotoJobDto,
  ReservationDto,
  RideJobDto,
} from '@coastline/api-contracts';
import { serviceForListingType, type ServiceKey } from './services';
import type { Tone } from './tone';
import { orderPhase } from './booking';
import { foodStatusPresentation } from './dining/delivery';
import { reservationStatusPresentation } from './dining/reservations';
import {
  dhakaDateKey,
  formatDateKey,
  formatIsoTime,
  formatTimeRange,
  localizeDigits,
  slotLabel,
} from './format';
import type { Language } from './i18n';

/** One row in the Trips timeline, whatever engine it came from (WP-12). */
export interface TripItem {
  ref: string;
  service: ServiceKey;
  title: string;
  subtitle: string;
  /** Dhaka date the trip starts on. */
  dateKey: string;
  /** Sort key: UTC start instant. */
  startAt: string;
  timeLabel: string;
  phase: OrderPhase;
  status: { label: string; tone: Tone };
  amountMinor: number;
  currency: string;
  /** Food orders in progress are "live". */
  live: boolean;
}

export type TripRefKind = 'order' | 'reservation' | 'food' | 'photo' | 'activity' | 'ride';

export function tripRefKind(ref: string): TripRefKind | null {
  if (/^(BK|HTL)-/i.test(ref)) return 'order';
  if (/^RS-/i.test(ref)) return 'reservation';
  if (/^FO-/i.test(ref)) return 'food';
  if (/^PJOB-/i.test(ref)) return 'photo';
  if (/^ACT-/i.test(ref)) return 'activity';
  if (/^RIDE-/i.test(ref)) return 'ride';
  return null;
}

export function offeringBookingToTrip(
  booking: OfferingBookingDto,
  lang: Language = 'en',
): TripItem {
  const bn = lang === 'bn';
  const firstLine = booking.lines[0];
  const startsAt = firstLine?.startsAt ?? booking.createdAt;
  const dateKey = dhakaDateKey(new Date(startsAt));
  const service: ServiceKey = serviceForListingType(booking.listingType) ?? 'things-to-do';
  const cancelled = booking.status === 'CANCELLED' || booking.status === 'EXPIRED';
  const completed = booking.status === 'COMPLETED' || booking.status === 'CHECKED_IN';
  const phase: OrderPhase = cancelled ? 'CANCELLED' : completed ? 'PAST' : 'UPCOMING';
  return {
    ref: booking.publicRef,
    service,
    title: booking.listingTitle,
    subtitle: `${booking.spotName ?? booking.destinationName} · ${localizeDigits(firstLine?.quantity ?? 1, lang)} ${bn ? 'টি বুক করা' : 'booked'}`,
    dateKey,
    startAt: startsAt,
    timeLabel: firstLine?.startsAt
      ? formatIsoTime(firstLine.startsAt, lang)
      : formatDateKey(dateKey, lang),
    phase,
    status: phaseStatus(phase, lang),
    amountMinor: booking.totalMinor,
    currency: booking.currency,
    live: false,
  };
}

function phaseStatus(phase: OrderPhase, lang: Language = 'en'): { label: string; tone: Tone } {
  const bn = lang === 'bn';
  switch (phase) {
    case 'ACTIVE':
      return { label: bn ? 'এখন চলছে' : 'Happening now', tone: 'success' };
    case 'UPCOMING':
      return { label: bn ? 'নিশ্চিত' : 'Confirmed', tone: 'info' };
    case 'CANCELLED':
      return { label: bn ? 'বাতিল' : 'Cancelled', tone: 'danger' };
    default:
      return { label: bn ? 'সম্পন্ন' : 'Completed', tone: 'neutral' };
  }
}

export function orderToTrip(order: OrderDto, lang: Language = 'en'): TripItem {
  const phase = orderPhase(order);
  const bn = lang === 'bn';
  const n = (value: number) => localizeDigits(value, lang);
  const hotel = order.hotelBookings?.[0];
  if (hotel) {
    const startAt = `${hotel.checkInDate}T${hotel.checkInTime || '14:00'}:00.000+06:00`;
    return {
      ref: order.publicRef,
      service: 'stay',
      title: hotel.hotelName,
      subtitle: bn
        ? `${hotel.roomTypeName} · ${n(hotel.nights)} রাত · ${n(hotel.guestsCount)} জন অতিথি`
        : `${hotel.roomTypeName} · ${hotel.nights} ${hotel.nights === 1 ? 'night' : 'nights'} · ${hotel.guestsCount} ${hotel.guestsCount === 1 ? 'guest' : 'guests'}`,
      dateKey: hotel.checkInDate,
      startAt: new Date(startAt).toISOString(),
      timeLabel: `${formatDateKey(hotel.checkInDate, lang)} – ${formatDateKey(hotel.checkOutDate, lang)} · ${bn ? 'চেক-ইন' : 'check-in'} ${slotLabel(hotel.checkInTime, lang)}`,
      phase,
      status: phaseStatus(phase, lang),
      amountMinor: order.totalMinor,
      currency: order.currency,
      live: false,
    };
  }
  const items = [...order.items].sort((a, b) => a.startAt.localeCompare(b.startAt));
  const first = items[0];
  const last = items.reduce(
    (end, item) => (item.endAt > end ? item.endAt : end),
    first?.endAt ?? order.placedAt,
  );
  const beds = [...new Set(items.map((item) => item.sunbedCode))];
  const startAt = first?.startAt ?? order.placedAt;
  return {
    ref: order.publicRef,
    service: 'sunbeds',
    title: bn
      ? `${first?.beachPointName ?? 'সৈকত'}-এ সানবেড`
      : `Sunbeds at ${first?.beachPointName ?? 'the beach'}`,
    subtitle: bn
      ? `${n(beds.length)}টি বেড · ${beds.join(', ')}`
      : `${beds.length} ${beds.length === 1 ? 'bed' : 'beds'} · ${beds.join(', ')}`,
    dateKey: dhakaDateKey(new Date(startAt)),
    startAt,
    timeLabel: formatTimeRange(startAt, last, lang),
    phase,
    status: phaseStatus(phase, lang),
    amountMinor: order.totalMinor,
    currency: order.currency,
    live: phase === 'ACTIVE',
  };
}

export function reservationToTrip(reservation: ReservationDto, lang: Language = 'en'): TripItem {
  const bn = lang === 'bn';
  const status =
    reservation.status === 'CONFIRMED'
      ? phaseStatus(reservation.phase, lang)
      : reservationStatusPresentation(reservation.status, lang);
  return {
    ref: reservation.publicRef,
    service: 'food',
    title: reservation.venue.name,
    subtitle: bn
      ? `টেবিল ${reservation.table.code} · ${localizeDigits(reservation.partySize, lang)} জন অতিথি`
      : `Table ${reservation.table.code} · ${reservation.partySize} ${reservation.partySize === 1 ? 'guest' : 'guests'}`,
    dateKey: dhakaDateKey(new Date(reservation.startAt)),
    startAt: reservation.startAt,
    timeLabel: formatTimeRange(reservation.startAt, reservation.endAt, lang),
    phase: reservation.status === 'CANCELLED' ? 'CANCELLED' : reservation.phase,
    status,
    amountMinor: reservation.depositMinor,
    currency: reservation.currency,
    live: reservation.phase === 'ACTIVE',
  };
}

export function foodOrderToTrip(order: FoodOrderDto, lang: Language = 'en'): TripItem {
  const bn = lang === 'bn';
  const open =
    order.status === 'PLACED' || order.status === 'PREPARING' || order.status === 'READY';
  const phase: OrderPhase = order.status === 'CANCELLED' ? 'CANCELLED' : open ? 'ACTIVE' : 'PAST';
  const items = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  const isTable = order.delivery.target === 'TABLE';
  return {
    ref: order.publicRef,
    service: 'food',
    title: isTable
      ? bn
        ? `${order.venue.name} · টেবিল ${order.delivery.tableCode ?? ''}`
        : `${order.venue.name} · Table ${order.delivery.tableCode ?? ''}`
      : bn
        ? `${order.venue.name} থেকে সানবেড ${order.delivery.sunbedCode ?? ''}`
        : `${order.venue.name} to sunbed ${order.delivery.sunbedCode ?? ''}`,
    subtitle: isTable
      ? bn
        ? `${localizeDigits(items, lang)}টি আইটেম · ডাইন-ইন`
        : `${items} ${items === 1 ? 'item' : 'items'} · Dine-in`
      : bn
        ? `${localizeDigits(items, lang)}টি আইটেম · ${order.delivery.beachPointName ?? ''}`
        : `${items} ${items === 1 ? 'item' : 'items'} · ${order.delivery.beachPointName ?? ''}`,
    dateKey: dhakaDateKey(new Date(order.placedAt)),
    startAt: order.placedAt,
    timeLabel: bn
      ? `অর্ডার ${formatIsoTime(order.placedAt, lang)}`
      : `Ordered ${formatIsoTime(order.placedAt)}`,
    phase,
    status: foodStatusPresentation(order.status, lang),
    amountMinor: order.totalMinor,
    currency: order.currency,
    live: open,
  };
}

export function isUpcoming(trip: TripItem): boolean {
  return trip.phase === 'UPCOMING' || trip.phase === 'ACTIVE';
}

export function photoJobToTrip(job: PhotoJobDto, lang: Language = 'en'): TripItem {
  const bn = lang === 'bn';
  const phase: OrderPhase =
    job.status === 'CANCELLED'
      ? 'CANCELLED'
      : job.status === 'SETTLED'
        ? 'PAST'
        : job.status === 'IN_PROGRESS' || job.status === 'DELIVERED'
          ? 'ACTIVE'
          : 'UPCOMING';

  const statusMap: Record<PhotoJobDto['status'], { label: string; tone: Tone }> = {
    PENDING_PAYMENT: { label: bn ? 'পেমেন্ট বাকি' : 'Payment pending', tone: 'warn' },
    AWAITING_APPROVAL: { label: bn ? 'অনুমোদনের অপেক্ষায়' : 'Awaiting approval', tone: 'info' },
    SCHEDULED: { label: bn ? 'নির্ধারিত' : 'Scheduled', tone: 'info' },
    IN_PROGRESS: { label: bn ? 'শুটিং চলছে' : 'Shooting', tone: 'success' },
    DELIVERED: { label: bn ? 'প্রিভিউ প্রস্তুত' : 'Previews ready', tone: 'success' },
    SETTLED: { label: bn ? 'নিষ্পত্তি হয়েছে' : 'Settled', tone: 'neutral' },
    DISPUTED: { label: bn ? 'বিরোধপূর্ণ' : 'Disputed', tone: 'danger' },
    CANCELLED: { label: bn ? 'বাতিল' : 'Cancelled', tone: 'danger' },
  };

  return {
    ref: job.publicRef,
    service: 'photographers',
    title: bn ? `${job.photographerName}-এর সঙ্গে শুটিং` : `Shoot with ${job.photographerName}`,
    subtitle: `${job.destinationName}${job.spotName ? ` · ${job.spotName}` : ''}`,
    dateKey: job.shootDate,
    startAt: job.createdAt,
    timeLabel: `${formatDateKey(job.shootDate, lang)} · ${job.timeSlot}`,
    phase,
    status: statusMap[job.status],
    amountMinor: job.finalTotalMinor ?? job.estimatedTotalMinor,
    currency: job.currency,
    live: job.status === 'IN_PROGRESS' || job.status === 'DELIVERED',
  };
}

export function rideJobToTrip(job: RideJobDto, lang: Language = 'en'): TripItem {
  const bn = lang === 'bn';
  const phase: OrderPhase =
    job.status === 'CANCELLED'
      ? 'CANCELLED'
      : job.status === 'COMPLETED' || job.status === 'SETTLED'
        ? 'PAST'
        : job.status === 'IN_PROGRESS'
          ? 'ACTIVE'
          : 'UPCOMING';
  const statusMap: Record<RideJobDto['status'], { label: string; tone: Tone }> = {
    PENDING_DEPOSIT: { label: bn ? 'জমা বাকি' : 'Deposit pending', tone: 'warn' },
    CONFIRMED: { label: bn ? 'নিশ্চিত' : 'Confirmed', tone: 'info' },
    IN_PROGRESS: { label: bn ? 'চলছে' : 'On the way', tone: 'success' },
    COMPLETED: { label: bn ? 'সম্পন্ন' : 'Completed', tone: 'success' },
    SETTLED: { label: bn ? 'নিষ্পত্তি হয়েছে' : 'Settled', tone: 'neutral' },
    CANCELLED: { label: bn ? 'বাতিল' : 'Cancelled', tone: 'danger' },
    DISPUTED: { label: bn ? 'বিরোধপূর্ণ' : 'Disputed', tone: 'danger' },
  };
  return {
    ref: job.publicRef,
    service: 'rides',
    title: `${job.vehicleLabel} · ${job.providerName}`,
    subtitle: `${job.pickupPoint} → ${job.dropoffPoint}`,
    dateKey: job.rideDate,
    startAt: job.createdAt,
    timeLabel: `${formatDateKey(job.rideDate, lang)} · ${job.timeWindow}`,
    phase,
    status: statusMap[job.status],
    amountMinor: job.finalTotalMinor ?? job.estimatedTotalMinor,
    currency: job.currency,
    live: job.status === 'IN_PROGRESS',
  };
}

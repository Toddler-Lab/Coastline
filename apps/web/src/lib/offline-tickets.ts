import type {
  FoodOrderDto,
  OfferingBookingDto,
  OrderDto,
  PaymentDto,
  PhotoJobDto,
  RideJobDto,
  ReservationDto,
  TicketDto,
} from '@coastline/api-contracts';
import { clientApi } from './api';
import {
  foodOrderToTrip,
  offeringBookingToTrip,
  orderToTrip,
  photoJobToTrip,
  reservationToTrip,
  rideJobToTrip,
  tripRefKind,
  type TripItem,
} from './trips';

export interface SavedTicket {
  /** Locally rendered QR for the offline document shell. */
  qrSvg?: string;
  trip: TripItem;
  ticket: TicketDto | null;
  payments: PaymentDto[];
  status: string;
}
const KEY = 'coastline_offline_tickets_v1';
interface Cache {
  userId: string;
  tickets: SavedTicket[];
}

/** One active account only. Storage failures never interrupt a booking. */
export function readTickets(userId: string): SavedTicket[] {
  try {
    const cache = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Cache | null;
    if (!userId || cache?.userId !== userId) {
      localStorage.removeItem(KEY);
      return [];
    }
    return Array.isArray(cache.tickets) ? cache.tickets : [];
  } catch {
    return [];
  }
}
export function clearTickets(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
export function saveTickets(userId: string, tickets: SavedTicket[]): void {
  try {
    if (!userId) {
      clearTickets();
      return;
    }
    const merged = new Map(readTickets(userId).map((t) => [t.trip.ref, t]));
    for (const ticket of tickets) {
      if (['CANCELLED', 'EXPIRED', 'PENDING_PAYMENT', 'PENDING_DEPOSIT'].includes(ticket.status))
        merged.delete(ticket.trip.ref);
      else {
        const previous = merged.get(ticket.trip.ref);
        merged.set(ticket.trip.ref, {
          ...ticket,
          qrSvg:
            ticket.qrSvg ??
            (previous?.ticket?.payload === ticket.ticket?.payload ? previous?.qrSvg : undefined),
        });
      }
    }
    localStorage.setItem(
      KEY,
      JSON.stringify({ userId, tickets: [...merged.values()].slice(-100) } satisfies Cache),
    );
  } catch {}
}
export const orderTicket = (v: OrderDto): SavedTicket => ({
  trip: orderToTrip(v),
  ticket: v.ticket,
  payments: v.payments,
  status: v.status,
});
export const reservationTicket = (v: ReservationDto): SavedTicket => ({
  trip: reservationToTrip(v),
  ticket: v.ticket,
  payments: v.payments,
  status: v.status,
});
export const foodTicket = (v: FoodOrderDto): SavedTicket => ({
  trip: foodOrderToTrip(v),
  ticket: null,
  payments: v.payments,
  status: v.status,
});
export const photoTicket = (v: PhotoJobDto): SavedTicket => ({
  trip: photoJobToTrip(v),
  ticket: v.ticket ?? null,
  payments: v.payments,
  status: v.status,
});
export const activityTicket = (v: OfferingBookingDto): SavedTicket => ({
  trip: offeringBookingToTrip(v),
  ticket: v.ticket,
  payments: v.payments,
  status: v.status,
});
export const rideTicket = (v: RideJobDto): SavedTicket => ({
  trip: rideJobToTrip(v),
  ticket: v.ticket ?? null,
  payments: v.payments ?? [],
  status: v.status,
});

/** Fetch only the public ticket/receipt summary; never cache job previews or messages. */
export async function fetchTicket(ref: string): Promise<SavedTicket> {
  const path = encodeURIComponent(ref);
  switch (tripRefKind(ref)) {
    case 'order':
      return orderTicket(await clientApi<OrderDto>(`/orders/${path}`));
    case 'reservation':
      return reservationTicket(await clientApi<ReservationDto>(`/dining/reservations/${path}`));
    case 'food':
      return foodTicket(await clientApi<FoodOrderDto>(`/dining/food-orders/${path}`));
    case 'photo':
      return photoTicket(await clientApi<PhotoJobDto>(`/photo-jobs/${path}`));
    case 'activity':
      return activityTicket(await clientApi<OfferingBookingDto>(`/bookings/${path}`));
    case 'ride': {
      const jobs = await clientApi<RideJobDto[]>('/rides/jobs/me');
      const job = jobs.find((j) => j.publicRef === ref);
      if (job) return rideTicket(job);
    }
  }
  throw new Error('Ticket unavailable');
}

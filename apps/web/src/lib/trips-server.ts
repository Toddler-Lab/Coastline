import type {
  FoodOrderDto,
  OfferingBookingDto,
  OrderDto,
  PhotoJobDto,
  ReservationDto,
  RideJobDto,
} from '@coastline/api-contracts';
import {
  orderTicket,
  reservationTicket,
  foodTicket,
  photoTicket,
  activityTicket,
  rideTicket,
  type SavedTicket,
} from './offline-tickets';
import { serverApi } from './server-api';
import type { Language } from './i18n';
import {
  foodOrderToTrip,
  offeringBookingToTrip,
  orderToTrip,
  photoJobToTrip,
  reservationToTrip,
  rideJobToTrip,
  type TripItem,
} from './trips';

export interface TripsResult {
  trips: TripItem[];
  tickets: SavedTicket[];
  failed: boolean;
}

/** Aggregates every engine's bookings for the signed-in visitor. */
export async function loadTrips(userId: string, lang: Language = 'en'): Promise<TripsResult> {
  const [orders, reservations, food, photoJobs, offerings, rides] = await Promise.allSettled([
    serverApi<OrderDto[] | { orders: OrderDto[] }>('/orders/me', userId),
    serverApi<ReservationDto[] | { reservations: ReservationDto[] }>(
      '/dining/reservations/me',
      userId,
    ),
    serverApi<FoodOrderDto[] | { orders: FoodOrderDto[] }>('/dining/food-orders/me', userId),
    serverApi<PhotoJobDto[]>('/photo-jobs/me', userId),
    serverApi<OfferingBookingDto[]>('/bookings/me', userId),
    serverApi<RideJobDto[]>('/rides/jobs/me', userId),
  ]);
  const trips: TripItem[] = [];
  const tickets: SavedTicket[] = [];
  if (orders.status === 'fulfilled') {
    const list = Array.isArray(orders.value) ? orders.value : orders.value.orders;
    trips.push(...list.map((item) => orderToTrip(item, lang)));
    tickets.push(...list.map(orderTicket));
  }
  if (reservations.status === 'fulfilled') {
    const list = Array.isArray(reservations.value)
      ? reservations.value
      : reservations.value.reservations;
    trips.push(...list.map((item) => reservationToTrip(item, lang)));
    tickets.push(...list.map(reservationTicket));
  }
  if (food.status === 'fulfilled') {
    const list = Array.isArray(food.value) ? food.value : food.value.orders;
    trips.push(...list.map((item) => foodOrderToTrip(item, lang)));
    tickets.push(...list.map(foodTicket));
  }
  if (photoJobs.status === 'fulfilled') {
    tickets.push(...photoJobs.value.map(photoTicket));
    trips.push(...photoJobs.value.map((item) => photoJobToTrip(item, lang)));
  }
  if (offerings.status === 'fulfilled') {
    tickets.push(...offerings.value.map(activityTicket));
    trips.push(...offerings.value.map((item) => offeringBookingToTrip(item, lang)));
  }
  if (rides.status === 'fulfilled') {
    tickets.push(...rides.value.map(rideTicket));
    trips.push(...rides.value.map((item) => rideJobToTrip(item, lang)));
  }
  return {
    trips,
    tickets,
    failed: [orders, reservations, food, photoJobs, offerings, rides].some(
      (result) => result.status === 'rejected',
    ),
  };
}

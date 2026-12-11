import type { QuoteRequestDto, RideQuoteRequestDto } from '@coastline/api-contracts';
import { serverApi } from './server-api';

export type TripRequestKind = 'PHOTO' | 'RIDE';

/** One photographer or ride request in the visitor's Trips → Requests list. */
export interface TripRequest {
  kind: TripRequestKind;
  ref: string;
  destinationSlug: string;
  destinationName: string;
  /** Dhaka date key of the shoot or ride. */
  date: string;
  timeWindow: string;
  status: string;
  /** Visitors only see their own bids (sealed), so this is a plain count. */
  bidCount: number;
  bidsCloseAt: string;
  createdAt: string;
  href: string;
}

export function photoRequestToTripRequest(dto: QuoteRequestDto): TripRequest {
  return {
    kind: 'PHOTO',
    ref: dto.publicRef,
    destinationSlug: dto.destinationSlug,
    destinationName: dto.destinationName,
    date: dto.shootDate,
    timeWindow: dto.timeWindow,
    status: dto.status,
    bidCount: dto.bids?.length ?? 0,
    bidsCloseAt: dto.bidsCloseAt,
    createdAt: dto.createdAt,
    href: `/d/${dto.destinationSlug}/photographers?tab=bids&request=${encodeURIComponent(dto.publicRef)}`,
  };
}

export function rideRequestToTripRequest(dto: RideQuoteRequestDto): TripRequest {
  return {
    kind: 'RIDE',
    ref: dto.publicRef,
    destinationSlug: dto.destinationSlug,
    destinationName: dto.destinationName,
    date: dto.rideDate,
    timeWindow: dto.timeWindow,
    status: dto.status,
    bidCount: dto.bids?.length ?? 0,
    bidsCloseAt: dto.bidsCloseAt,
    createdAt: dto.createdAt,
    href: `/d/${dto.destinationSlug}/rides?tab=request&request=${encodeURIComponent(dto.publicRef)}`,
  };
}

/** Open requests first by closing time, then everything else newest first. */
export function sortTripRequests(list: TripRequest[]): TripRequest[] {
  return [...list].sort((a, b) => {
    const aOpen = a.status === 'OPEN';
    const bOpen = b.status === 'OPEN';
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    if (aOpen) return a.bidsCloseAt.localeCompare(b.bidsCloseAt);
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/** "Open" means status OPEN only. */
export function openRequestCount(list: TripRequest[]): number {
  return list.filter((request) => request.status === 'OPEN').length;
}

export async function loadTripRequests(
  userId: string,
): Promise<{ requests: TripRequest[]; failed: TripRequestKind[] }> {
  const [photo, ride] = await Promise.allSettled([
    serverApi<QuoteRequestDto[]>('/quote-requests/me', userId),
    serverApi<RideQuoteRequestDto[]>('/rides/requests/me', userId),
  ]);
  const requests: TripRequest[] = [];
  const failed: TripRequestKind[] = [];
  if (photo.status === 'fulfilled') requests.push(...photo.value.map(photoRequestToTripRequest));
  else failed.push('PHOTO');
  if (ride.status === 'fulfilled') requests.push(...ride.value.map(rideRequestToTripRequest));
  else failed.push('RIDE');
  return { requests: sortTripRequests(requests), failed };
}

import type {
  CreateRideBidInput,
  CreateRideCounterInput,
  CreateRideQuoteRequestInput,
  CreateRideVehicleOfferInput,
  RideBidDto,
  RideJobDto,
  RidePackageDto,
  BookRidePackageInput,
  RideQuoteRequestDto,
  RideVehicleOfferDto,
} from '@coastline/api-contracts';
import { clientApi } from './api';

function idempotencyHeaders(): HeadersInit {
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return { 'Idempotency-Key': key };
}

export async function createRideRequest(
  input: CreateRideQuoteRequestInput,
): Promise<RideQuoteRequestDto> {
  return clientApi<RideQuoteRequestDto>('/rides/requests', {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify(input),
  });
}

export async function listMyRideRequests(): Promise<RideQuoteRequestDto[]> {
  return clientApi<RideQuoteRequestDto[]>('/rides/requests/me');
}

export async function counterRideBid(
  bidId: string,
  input: CreateRideCounterInput,
): Promise<RideQuoteRequestDto> {
  return clientApi<RideQuoteRequestDto>(`/rides/bids/${bidId}/counter`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function acceptRideBid(
  bidId: string,
  paymentMethod: 'BKASH' | 'NAGAD' | 'CARD' = 'BKASH',
): Promise<RideJobDto> {
  return clientApi<RideJobDto>(`/rides/bids/${bidId}/accept`, {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify({ paymentMethod }),
  });
}

export async function createRideVehicleOffer(
  input: CreateRideVehicleOfferInput,
): Promise<RideVehicleOfferDto> {
  return clientApi<RideVehicleOfferDto>('/rides/offers', {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify(input),
  });
}

export async function listMyRideVehicleOffers(): Promise<RideVehicleOfferDto[]> {
  return clientApi<RideVehicleOfferDto[]>('/rides/offers/me');
}

export async function listMyRideJobs(): Promise<RideJobDto[]> {
  return clientApi<RideJobDto[]>('/rides/jobs/me');
}

export async function settleRideJob(
  ref: string,
  paymentMethod: 'BKASH' | 'NAGAD' | 'CARD' = 'BKASH',
): Promise<RideJobDto> {
  return clientApi<RideJobDto>(`/rides/jobs/${ref}/settle`, {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify({ paymentMethod }),
  });
}

export async function attachRouteToRideJob(ref: string, tourRouteId: string): Promise<RideJobDto> {
  return clientApi<RideJobDto>(`/rides/jobs/${ref}/attach-route`, {
    method: 'POST',
    body: JSON.stringify({ tourRouteId }),
  });
}

// Provider Workspace APIs
export async function listProviderRideRequests(): Promise<RideQuoteRequestDto[]> {
  return clientApi<RideQuoteRequestDto[]>('/provider/rides/requests');
}

export async function submitProviderRideBid(
  requestRef: string,
  input: CreateRideBidInput,
): Promise<RideBidDto> {
  return clientApi<RideBidDto>(`/provider/rides/requests/${requestRef}/bids`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function withdrawProviderRideBid(bidId: string): Promise<RideBidDto> {
  return clientApi<RideBidDto>(`/provider/rides/bids/${bidId}/withdraw`, {
    method: 'POST',
  });
}

export async function respondProviderRideCounter(
  counterId: string,
  decision: 'ACCEPTED' | 'DECLINED',
): Promise<RideBidDto> {
  return clientApi<RideBidDto>(`/provider/rides/counters/${counterId}/respond`, {
    method: 'POST',
    body: JSON.stringify({ decision }),
  });
}

export async function listProviderVehicleOffers(): Promise<RideVehicleOfferDto[]> {
  return clientApi<RideVehicleOfferDto[]>('/provider/rides/offers');
}

export async function respondProviderVehicleOffer(
  offerRef: string,
  decision: 'ACCEPTED' | 'COUNTERED' | 'DECLINED',
  counterFareMinor?: number,
): Promise<RideVehicleOfferDto> {
  return clientApi<RideVehicleOfferDto>(`/provider/rides/offers/${offerRef}/respond`, {
    method: 'POST',
    body: JSON.stringify({ decision, counterFareMinor }),
  });
}

export async function listProviderRideJobs(): Promise<RideJobDto[]> {
  return clientApi<RideJobDto[]>('/provider/rides/jobs');
}

export async function startProviderRideJob(ref: string): Promise<RideJobDto> {
  return clientApi<RideJobDto>(`/provider/rides/jobs/${ref}/start`, {
    method: 'POST',
  });
}

export async function completeProviderRideJob(
  ref: string,
  actualHours: number,
): Promise<RideJobDto> {
  return clientApi<RideJobDto>(`/provider/rides/jobs/${ref}/complete`, {
    method: 'POST',
    body: JSON.stringify({ actualHours }),
  });
}

export async function listRidePackages(destination?: string): Promise<RidePackageDto[]> {
  return clientApi(
    `/rides/packages${destination ? `?destination=${encodeURIComponent(destination)}` : ''}`,
  );
}
export async function bookRidePackage(
  slug: string,
  input: BookRidePackageInput,
): Promise<RideJobDto> {
  return clientApi(`/rides/packages/${encodeURIComponent(slug)}/book`, {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify(input),
  });
}
export async function acceptRideVehicleCounter(ref: string): Promise<RideJobDto> {
  return clientApi(`/rides/offers/${encodeURIComponent(ref)}/accept-counter`, {
    method: 'POST',
    headers: idempotencyHeaders(),
  });
}

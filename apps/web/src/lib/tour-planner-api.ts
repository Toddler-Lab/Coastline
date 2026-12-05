import type {
  ComputeTourRouteRequest,
  ComputeTourRouteResponse,
  CreateSharedTourRouteRequest,
  PlannerCatalogResponse,
  SharedTourRouteDto,
  TourPlacePoint,
  TourRoutePresetDto,
} from '@coastline/api-contracts';
import { clientApi, serverApi } from './api';

export async function getPlannerCatalogClient(
  destination?: string,
): Promise<PlannerCatalogResponse> {
  const query = destination ? `?destination=${encodeURIComponent(destination)}` : '';
  return clientApi<PlannerCatalogResponse>(`/tour-planner/catalog${query}`);
}

export async function getPlannerCatalogServer(
  userId: string,
  destination?: string,
): Promise<PlannerCatalogResponse> {
  const query = destination ? `?destination=${encodeURIComponent(destination)}` : '';
  return serverApi<PlannerCatalogResponse>(`/tour-planner/catalog${query}`, userId);
}

export async function getTourPlannerPresets(): Promise<TourRoutePresetDto[]> {
  return clientApi<TourRoutePresetDto[]>('/tour-planner/presets');
}

export async function geocodeTourPlaces(query: string): Promise<TourPlacePoint[]> {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  return clientApi<TourPlacePoint[]>(`/tour-planner/geocode?${params.toString()}`);
}

export async function computeTourRoute(
  body: ComputeTourRouteRequest,
): Promise<ComputeTourRouteResponse> {
  return clientApi<ComputeTourRouteResponse>('/tour-planner/route', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function createSharedTourRoute(
  body: CreateSharedTourRouteRequest,
): Promise<SharedTourRouteDto> {
  return clientApi<SharedTourRouteDto>('/tour-planner/routes', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getSharedTourRouteClient(shareCode: string): Promise<SharedTourRouteDto> {
  return clientApi<SharedTourRouteDto>(`/tour-planner/routes/${encodeURIComponent(shareCode)}`);
}

export async function getSharedTourRouteServer(
  shareCode: string,
  userId: string,
): Promise<SharedTourRouteDto> {
  return serverApi<SharedTourRouteDto>(
    `/tour-planner/routes/${encodeURIComponent(shareCode)}`,
    userId,
  );
}

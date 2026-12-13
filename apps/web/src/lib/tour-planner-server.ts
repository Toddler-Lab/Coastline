import type {
  PlannerCatalogResponse,
  SharedTourRouteDto,
  TourRouteHistoryItemDto,
  TourRoutePresetDto,
} from '@coastline/api-contracts';
import { serverApi } from './server-api';

/** Ready-made origin/destination pairs (design.md 7.17), such as Laboni -> Inani. */
export async function getTourPlannerPresetsServer(userId: string): Promise<TourRoutePresetDto[]> {
  return serverApi<TourRoutePresetDto[]>('/tour-planner/presets', userId);
}

export async function getPlannerCatalogServer(
  userId: string,
  destination?: string,
): Promise<PlannerCatalogResponse> {
  const query = destination ? `?destination=${encodeURIComponent(destination)}` : '';
  return serverApi<PlannerCatalogResponse>(`/tour-planner/catalog${query}`, userId);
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

export async function listMyTourRoutesServer(userId: string): Promise<TourRouteHistoryItemDto[]> {
  return serverApi<TourRouteHistoryItemDto[]>('/tour-planner/routes', userId);
}

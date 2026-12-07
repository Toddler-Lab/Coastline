import type { PlannerCatalogResponse, SharedTourRouteDto } from '@coastline/api-contracts';
import { serverApi } from './server-api';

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

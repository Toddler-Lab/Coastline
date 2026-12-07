import type {
  FoundItemBoardDto,
  LostFoundCategory,
  LostFoundDetailDto,
  LostFoundKind,
  LostFoundStaffClaimDto,
  LostFoundStaffItemDto,
  LostFoundStaffRowDto,
  LostFoundStatus,
  MyLostFoundDto,
} from '@coastline/api-contracts';
import { serverApi } from './server-api';
import { isNotFound, loadDestination, loadDestinations } from './places-server';

export interface PlaceOption {
  slug: string;
  name: string;
  spots: Array<{ slug: string; name: string }>;
}

/** Destinations with their spots, for the report and log forms. */
export async function loadPlaceOptions(userId: string): Promise<PlaceOption[]> {
  const { destinations } = await loadDestinations(userId);
  const details = await Promise.all(
    destinations.map((destination) => loadDestination(destination.slug, userId).catch(() => null)),
  );
  return destinations.map((destination, index) => ({
    slug: destination.slug,
    name: destination.name,
    spots: (details[index]?.spots ?? []).map((spot) => ({ slug: spot.slug, name: spot.name })),
  }));
}

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
}

export function loadBoard(
  userId: string,
  params: { destination?: string; spot?: string; category?: LostFoundCategory; cursor?: string },
): Promise<FoundItemBoardDto> {
  return serverApi<FoundItemBoardDto>(`/lost-found${query(params)}`, userId);
}

/** Null when the item does not exist or the viewer may not see it. */
export async function loadLostFoundDetail(
  ref: string,
  userId: string,
): Promise<LostFoundDetailDto | null> {
  try {
    return await serverApi<LostFoundDetailDto>(`/lost-found/${encodeURIComponent(ref)}`, userId);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export function loadMyLostFound(userId: string): Promise<MyLostFoundDto> {
  return serverApi<MyLostFoundDto>('/lost-found/me', userId);
}

export function loadStaffRows(
  userId: string,
  base: '/desk/lost-found' | '/admin/lost-found' | '/provider/lost-found',
  params: { kind?: LostFoundKind; status?: LostFoundStatus; q?: string } = {},
): Promise<LostFoundStaffRowDto[]> {
  return serverApi<LostFoundStaffRowDto[]>(`${base}${query(params)}`, userId);
}

export async function loadStaffItem(
  userId: string,
  base: '/desk/lost-found' | '/admin/lost-found',
  ref: string,
): Promise<LostFoundStaffItemDto | null> {
  try {
    return await serverApi<LostFoundStaffItemDto>(`${base}/${encodeURIComponent(ref)}`, userId);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export function loadClaimsQueue(userId: string): Promise<LostFoundStaffClaimDto[]> {
  return serverApi<LostFoundStaffClaimDto[]>('/desk/claims', userId);
}

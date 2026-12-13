import { TOUR_STOP_CATEGORIES, type PlannerListingType } from '@coastline/api-contracts';
import type { RealMapPlace } from './tour-planner-map-inner';

export const PLANNER_SESSION_STORAGE_KEY = 'coastline:planner:route:v1';

const VALID_CATEGORIES = new Set<string>(TOUR_STOP_CATEGORIES);
const VALID_LISTING_TYPES = new Set<PlannerListingType>(['SPOT', 'STAY', 'DINING', 'ACTIVITY']);
const MAX_CHECKPOINTS = 10;

export interface PlannerSessionState {
  activeRegion: string;
  origin: RealMapPlace | null;
  checkpoints: RealMapPlace[];
  destination: RealMapPlace | null;
}

function resolveSessionStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function isOptionalNullableString(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === 'string';
}

function isOptionalNullableFiniteNumber(value: unknown): value is number | null | undefined {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

function isValidRealMapPlace(value: unknown): value is RealMapPlace {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;

  if (typeof candidate.id !== 'string' || candidate.id.trim().length === 0) return false;
  if (typeof candidate.name !== 'string' || candidate.name.trim().length === 0) return false;
  if (typeof candidate.category !== 'string' || !VALID_CATEGORIES.has(candidate.category)) {
    return false;
  }
  if (typeof candidate.subtitle !== 'string') return false;
  if (
    typeof candidate.latitude !== 'number' ||
    !Number.isFinite(candidate.latitude) ||
    candidate.latitude < -90 ||
    candidate.latitude > 90
  ) {
    return false;
  }
  if (
    typeof candidate.longitude !== 'number' ||
    !Number.isFinite(candidate.longitude) ||
    candidate.longitude < -180 ||
    candidate.longitude > 180
  ) {
    return false;
  }
  if (typeof candidate.sourceName !== 'string' || candidate.sourceName.trim().length === 0) {
    return false;
  }

  if (!isOptionalNullableString(candidate.nameBn)) return false;
  if (!isOptionalNullableString(candidate.href)) return false;
  if (!isOptionalNullableString(candidate.listingPublicId)) return false;
  if (!isOptionalNullableString(candidate.imageUrl)) return false;
  if (!isOptionalNullableFiniteNumber(candidate.fromPriceMinor)) return false;
  if (!isOptionalNullableString(candidate.currency)) return false;
  if (!isOptionalNullableFiniteNumber(candidate.ratingAvg)) return false;
  if (!isOptionalNullableFiniteNumber(candidate.ratingCount)) return false;
  if (!isOptionalNullableString(candidate.bookHref)) return false;
  if (
    candidate.kind !== undefined &&
    candidate.kind !== 'COASTLINE_LISTING' &&
    candidate.kind !== 'GENERAL_PLACE'
  ) {
    return false;
  }
  if (
    candidate.listingType !== undefined &&
    (typeof candidate.listingType !== 'string' ||
      !VALID_LISTING_TYPES.has(candidate.listingType as PlannerListingType))
  ) {
    return false;
  }

  return true;
}

/**
 * Loads temporary planner route state from `sessionStorage`, returning `null`
 * safely if the payload is absent, corrupt, or fails structural validation.
 */
export function loadPlannerSession(storage?: Storage): PlannerSessionState | null {
  const target = resolveSessionStorage(storage);
  if (!target) return null;

  try {
    const raw = target.getItem(PLANNER_SESSION_STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    const record = parsed as Record<string, unknown>;
    if (typeof record.activeRegion !== 'string' || record.activeRegion.trim().length === 0) {
      return null;
    }

    if (record.origin !== null && !isValidRealMapPlace(record.origin)) {
      return null;
    }
    if (record.destination !== null && !isValidRealMapPlace(record.destination)) {
      return null;
    }
    if (!Array.isArray(record.checkpoints) || record.checkpoints.length > MAX_CHECKPOINTS) {
      return null;
    }
    for (const cp of record.checkpoints) {
      if (!isValidRealMapPlace(cp)) return null;
    }

    return {
      activeRegion: record.activeRegion,
      origin: record.origin,
      checkpoints: record.checkpoints,
      destination: record.destination,
    };
  } catch {
    return null;
  }
}

/**
 * Saves temporary planner route state across booking navigation in `sessionStorage`.
 * Swallows storage errors (e.g. private browsing or quota limits) safely.
 */
export function savePlannerSession(state: PlannerSessionState, storage?: Storage): void {
  const target = resolveSessionStorage(storage);
  if (!target) return;

  try {
    target.setItem(PLANNER_SESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or security restrictions so planning continues uninterrupted.
  }
}

export function clearPlannerSession(storage?: Storage): void {
  const target = resolveSessionStorage(storage);
  if (!target) return;
  try {
    target.removeItem(PLANNER_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage quota or security restrictions so planning continues uninterrupted.
  }
}

const SHARE_CODE_PATTERN = /^[A-Z0-9-]{4,24}$/i;

export function getPlannerReturnRoute(
  searchParams: Record<string, string | string[] | undefined> | undefined,
): string | null {
  const raw = searchParams?.route;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!SHARE_CODE_PATTERN.test(trimmed)) return null;
  return trimmed.toUpperCase();
}

/**
 * Appends `?from=plan` (and optional `&route=<code>`) to a listing or booking link
 * while preserving existing query parameters and URL hash fragments.
 */
export function withPlannerReturnQuery(href: string, routeCode?: string | null): string {
  const trimmed = href.trim();
  if (!trimmed) return href;

  const hashIndex = trimmed.indexOf('#');
  const beforeHash = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  const hashPart = hashIndex >= 0 ? trimmed.slice(hashIndex) : '';

  const queryIndex = beforeHash.indexOf('?');
  const basePath = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const params = new URLSearchParams(queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : '');
  params.set('from', 'plan');
  const normalizedRoute = routeCode?.trim();
  if (normalizedRoute && SHARE_CODE_PATTERN.test(normalizedRoute)) {
    params.set('route', normalizedRoute.toUpperCase());
  }

  return `${basePath}?${params.toString()}${hashPart}`;
}

import type { ListedPlannerPlaceDto } from '@coastline/api-contracts';
import { formatMoney, localizeDigits } from '@/lib/format';
import type { Language } from '@/lib/i18n';
import { haversineMeters } from './route-animation';
import type { RealMapPlace } from './tour-planner-map-inner';

const DEDUPE_DISTANCE_METERS = 150;

/**
 * Converts a Coastline catalog place DTO into a map-ready `RealMapPlace`
 * without inventing missing price, rating, or media fields.
 */
export function toRealMapPlace(place: ListedPlannerPlaceDto): RealMapPlace {
  return {
    id: place.id,
    name: place.name,
    nameBn: place.nameBn ?? null,
    category: place.category,
    subtitle: place.subtitle?.trim() || place.destinationName,
    latitude: place.latitude,
    longitude: place.longitude,
    sourceName: 'Coastline',
    href: place.href ?? null,
    kind: place.kind,
    listingPublicId: place.listingPublicId ?? null,
    imageUrl: place.imageUrl ?? null,
    fromPriceMinor: place.fromPriceMinor ?? null,
    currency: place.currency ?? null,
    ratingAvg: place.ratingAvg ?? null,
    ratingCount: place.ratingCount ?? null,
    bookHref: place.bookHref ?? null,
    listingType: place.listingType,
  };
}

/**
 * Formats a route or stop distance in meters with localized units (`m`/`km` or `মি`/`কিমি`).
 */
export function formatPlannerDistance(meters: number | null, lang: Language): string | null {
  if (meters === null || !Number.isFinite(meters) || meters < 0) return null;
  const bn = lang === 'bn';
  if (meters < 1000) {
    return `${localizeDigits(Math.round(meters), lang)} ${bn ? 'মি' : 'm'}`;
  }
  return `${localizeDigits((meters / 1000).toFixed(1), lang)} ${bn ? 'কিমি' : 'km'}`;
}

/**
 * Formats a route duration in seconds with localized units (`min`/`h` or `মিনিট`/`ঘণ্টা`).
 */
export function formatPlannerDuration(seconds: number | null, lang: Language): string | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return null;
  const mins = Math.max(1, Math.round(seconds / 60));
  const bn = lang === 'bn';

  if (mins < 60) {
    return bn ? `${localizeDigits(mins, lang)} মিনিট` : `${mins} min`;
  }

  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (bn) {
    return rem > 0
      ? `${localizeDigits(hrs, lang)} ঘণ্টা ${localizeDigits(rem, lang)} মিনিট`
      : `${localizeDigits(hrs, lang)} ঘণ্টা`;
  }
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Formats a positive minor-unit price for planner cards; omits missing or zero prices.
 */
export function formatPlannerPrice(
  minor: number | null | undefined,
  currency: string | null | undefined,
  lang: Language,
): string | null {
  if (typeof minor !== 'number' || !Number.isFinite(minor) || minor <= 0) {
    return null;
  }
  return formatMoney(Math.round(minor), currency || 'BDT', lang);
}

/**
 * Collapses search results with identical normalized names located within ~150m.
 */
export function dedupeSearchResults<
  T extends { name: string; latitude: number; longitude: number },
>(results: T[]): T[] {
  const seen: Array<{ norm: string; latitude: number; longitude: number }> = [];
  const out: T[] = [];

  for (const item of results) {
    if (!Number.isFinite(item.latitude) || !Number.isFinite(item.longitude)) continue;
    const norm = item.name.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!norm) continue;

    const isDuplicate = seen.some(
      (entry) =>
        entry.norm === norm &&
        haversineMeters(entry.latitude, entry.longitude, item.latitude, item.longitude) <
          DEDUPE_DISTANCE_METERS,
    );
    if (isDuplicate) continue;

    seen.push({ norm, latitude: item.latitude, longitude: item.longitude });
    out.push(item);
  }

  return out;
}

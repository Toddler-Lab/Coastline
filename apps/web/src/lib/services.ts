import type { ListingType } from '@coastline/api-contracts';
import {
  BedDouble,
  Camera,
  Car,
  Compass,
  Umbrella,
  UtensilsCrossed,
  type LucideIcon,
} from '@/components/ui/icons';

/**
 * The service vocabulary (design.md §5.3): one key, one name and one icon each, everywhere —
 * tiles, chips, filters, tickets, URLs and the footer. Nearby (facilities, shops), Know and Help
 * are info layers, not services.
 */
export const SERVICE_KEYS = [
  'stay',
  'food',
  'sunbeds',
  'rides',
  'things-to-do',
  'photographers',
] as const;

export type ServiceKey = (typeof SERVICE_KEYS)[number];
export type ServiceStatus = 'live' | 'preview' | 'planned';

export interface ServiceMeta {
  key: ServiceKey;
  label: string;
  labelBn: string;
  /** Plural noun for "No ___ here yet". */
  noun: string;
  /** Singular noun for a count of one. */
  one: string;
  icon: LucideIcon;
  /** Short line under the tile title. */
  blurb: string;
  blurbBn: string;
  status: ServiceStatus;
  /** Listing types this service lists. */
  listingTypes: readonly ListingType[];
}

export const SERVICES: Record<ServiceKey, ServiceMeta> = {
  stay: {
    key: 'stay',
    label: 'Stay',
    labelBn: 'থাকা',
    noun: 'places to stay',
    one: 'place to stay',
    icon: BedDouble,
    blurb: 'Hotels and resorts',
    blurbBn: 'হোটেল ও রিসোর্ট',
    status: 'live',
    listingTypes: ['STAY'],
  },
  food: {
    key: 'food',
    label: 'Food',
    labelBn: 'খাবার',
    noun: 'places to eat',
    one: 'place to eat',
    icon: UtensilsCrossed,
    blurb: 'Tables and sunbed delivery',
    blurbBn: 'টেবিল ও সানবেড ডেলিভারি',
    status: 'live',
    listingTypes: ['DINING'],
  },
  sunbeds: {
    key: 'sunbeds',
    label: 'Sunbeds',
    labelBn: 'সানবেড',
    noun: 'sunbeds',
    one: 'sunbed',
    icon: Umbrella,
    blurb: 'Book by the hour',
    blurbBn: 'ঘণ্টা হিসেবে বুক করুন',
    status: 'live',
    listingTypes: ['SUNBED'],
  },
  rides: {
    key: 'rides',
    label: 'Get around',
    labelBn: 'যাতায়াত',
    noun: 'rides',
    one: 'ride',
    icon: Car,
    blurb: 'Bike, TomTom, car, Hiace & jeep hire',
    blurbBn: 'বাইক, টমটম, কার, হাইএস ও জিপ ভাড়া',
    status: 'live',
    listingTypes: ['RIDE'],
  },
  'things-to-do': {
    key: 'things-to-do',
    label: 'Things to do',
    labelBn: 'করণীয়',
    noun: 'things to do',
    one: 'thing to do',
    icon: Compass,
    blurb: 'Boat trips, tours, activities & passes',
    blurbBn: 'নৌভ্রমণ, ট্যুর, অ্যাক্টিভিটি ও পাস',
    status: 'live',
    listingTypes: ['TOUR', 'ACTIVITY', 'BOAT', 'TICKET'],
  },
  photographers: {
    key: 'photographers',
    label: 'Photographers',
    labelBn: 'ফটোগ্রাফার',
    noun: 'photographers',
    one: 'photographer',
    icon: Camera,
    blurb: 'Packages and bids',
    blurbBn: 'প্যাকেজ ও বিডিং',
    status: 'live',
    listingTypes: ['PHOTOGRAPHER', 'GUIDE'],
  },
};

/** v2 service keys that now live inside a v3 service (redirected, never shown). */
const LEGACY_ALIASES: Record<string, ServiceKey> = {
  activities: 'things-to-do',
  boats: 'things-to-do',
  tours: 'things-to-do',
  tickets: 'things-to-do',
};

export function isServiceKey(value: string): value is ServiceKey {
  return (SERVICE_KEYS as readonly string[]).includes(value);
}

/** The v3 service for a current or retired key, or null for anything else. */
export function resolveServiceKey(value: string): ServiceKey | null {
  if (isServiceKey(value)) return value;
  return LEGACY_ALIASES[value] ?? null;
}

/** The service a listing type belongs to (for icons on tickets, cards and filters). */
export function serviceForListingType(type: ListingType): ServiceKey | null {
  return SERVICE_KEYS.find((key) => SERVICES[key].listingTypes.includes(type)) ?? null;
}

export function listingTypesFor(key: ServiceKey): readonly ListingType[] {
  return SERVICES[key].listingTypes;
}

/** Live services ready for booking across Explore, destinations, and spots. */
export function getLiveServices(): ServiceMeta[] {
  return SERVICE_KEYS.map((key) => SERVICES[key]).filter((s) => s.status === 'live');
}

/** Preview services shown with an explicit preview badge. */
export function getPreviewServices(): ServiceMeta[] {
  return SERVICE_KEYS.map((key) => SERVICES[key]).filter((s) => s.status === 'preview');
}

/**
 * The one service list link: the destination list with the spot preselected when a destination
 * is known, otherwise the cross-destination search.
 */
export function serviceHref(
  key: ServiceKey,
  destinationSlug?: string | null,
  spotSlug?: string | null,
): string {
  if (!destinationSlug) return `/search?type=${key}`;
  const base = `/d/${destinationSlug}/${key}`;
  return spotSlug ? `${base}?spot=${encodeURIComponent(spotSlug)}` : base;
}

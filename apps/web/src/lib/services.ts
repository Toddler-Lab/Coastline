import {
  Building2,
  Camera,
  Car,
  Compass,
  Sailboat,
  ShoppingBag,
  Ticket,
  Umbrella,
  UtensilsCrossed,
  BedDouble,
  Waves,
  type LucideIcon,
} from '@/components/ui/icons';

/**
 * Service types (design.md 6.1 and 7.4). Each type has one fixed icon used
 * everywhere: tile, card badge, ticket and filter.
 */
export const SERVICE_KEYS = [
  'stay',
  'food',
  'sunbeds',
  'activities',
  'rides',
  'boats',
  'tours',
  'tickets',
  'photographers',
  'shopping',
  'facilities',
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
  globalHref?: string;
}

export const SERVICES: Record<ServiceKey, ServiceMeta> = {
  stay: {
    key: 'stay',
    label: 'Stays',
    labelBn: 'থাকা',
    noun: 'places to stay',
    one: 'place to stay',
    icon: BedDouble,
    blurb: 'Hotels and resorts',
    blurbBn: 'হোটেল ও রিসোর্ট',
    status: 'live',
    globalHref: '/stays',
  },
  food: {
    key: 'food',
    label: 'Dining',
    labelBn: 'খাবার',
    noun: 'places to eat',
    one: 'place to eat',
    icon: UtensilsCrossed,
    blurb: 'Tables and sunbed delivery',
    blurbBn: 'টেবিল ও সানবেড ডেলিভারি',
    status: 'live',
    globalHref: '/dining',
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
    globalHref: '/sunbeds',
  },
  activities: {
    key: 'activities',
    label: 'Activities',
    labelBn: 'অ্যাক্টিভিটি',
    noun: 'activities',
    one: 'activity',
    icon: Waves,
    blurb: 'Boats, tours, rentals & passes',
    blurbBn: 'নৌকা, ট্যুর, রাইড ও পাস',
    status: 'live',
    globalHref: '/activities',
  },
  rides: {
    key: 'rides',
    label: 'Rides',
    labelBn: 'রাইড',
    noun: 'rides',
    one: 'ride',
    icon: Car,
    blurb: 'Bike, TomTom, Car, Hiace & Jeep hire',
    blurbBn: 'বাইক, টমটম, কার, হাইএস ও জিপ ভাড়া',
    status: 'live',
    globalHref: '/rides',
  },
  boats: {
    key: 'boats',
    label: 'Boats',
    labelBn: 'নৌকা',
    noun: 'boat trips',
    one: 'boat trip',
    icon: Sailboat,
    blurb: 'Trips and hire',
    blurbBn: 'নৌভ্রমণ ও ভাড়া',
    status: 'planned',
  },
  tours: {
    key: 'tours',
    label: 'Tours',
    labelBn: 'ট্যুর',
    noun: 'tours and activities',
    one: 'tour',
    icon: Compass,
    blurb: 'Guided days out',
    blurbBn: 'গাইডেড ট্যুর',
    status: 'planned',
  },
  tickets: {
    key: 'tickets',
    label: 'Tickets',
    labelBn: 'টিকিট',
    noun: 'entry tickets',
    one: 'entry ticket',
    icon: Ticket,
    blurb: 'Parks and sites',
    blurbBn: 'পার্ক ও দর্শনীয় স্থান',
    status: 'planned',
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
    status: 'preview',
    globalHref: '/photographers',
  },
  shopping: {
    key: 'shopping',
    label: 'Shopping',
    labelBn: 'শপিং',
    noun: 'shops',
    one: 'shop',
    icon: ShoppingBag,
    blurb: 'Local markets',
    blurbBn: 'স্থানীয় বাজার',
    status: 'planned',
  },
  facilities: {
    key: 'facilities',
    label: 'Facilities',
    labelBn: 'সুবিধা',
    noun: 'facilities',
    one: 'facility',
    icon: Building2,
    blurb: 'ATM, pharmacy, washroom',
    blurbBn: 'এটিএম, ফার্মেসি, ওয়াশরুম',
    status: 'planned',
  },
};

export function isServiceKey(value: string): value is ServiceKey {
  return (SERVICE_KEYS as readonly string[]).includes(value);
}

/** Live services ready for booking across Explore, destinations, and spots. */
export function getLiveServices(): ServiceMeta[] {
  return SERVICE_KEYS.map((key) => SERVICES[key]).filter((s) => s.status === 'live');
}

/** Preview services shown with an explicit preview badge. */
export function getPreviewServices(): ServiceMeta[] {
  return SERVICE_KEYS.map((key) => SERVICES[key]).filter((s) => s.status === 'preview');
}

/** Canonical href for a service, scoped to destination/spot when available. */
export function serviceHref(
  key: ServiceKey,
  destinationSlug?: string | null,
  spotSlug?: string | null,
): string {
  if (destinationSlug && spotSlug) {
    return `/d/${destinationSlug}/s/${spotSlug}/${key}`;
  }
  if (destinationSlug) {
    return `/d/${destinationSlug}/${key}`;
  }
  return SERVICES[key].globalHref ?? '/search';
}

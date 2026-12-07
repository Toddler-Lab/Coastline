import type { ListingSummaryDto } from '@coastline/api-contracts';

export type ActivityCategory = 'tours' | 'rides' | 'boats' | 'tickets';
export type ActivityBookingMode = 'TIME_SLOT' | 'DEPARTURE' | 'ENTRY';

export interface ActivitySlot {
  id: string;
  time: string;
  label: string;
  remaining: number;
  popular?: boolean;
}

export interface ActivityItem {
  slug: string;
  title: string;
  titleBn: string;
  destinationSlug: 'coxs-bazar' | 'sylhet' | 'rangamati';
  destinationName: string;
  spotSlug: string;
  spotName: string;
  category: ActivityCategory;
  bookingMode: ActivityBookingMode;
  summary: string;
  description: string;
  priceMinor: number;
  currency: 'BDT';
  priceUnitLabel: string;
  duration: string;
  groupLimit: string;
  rating: number;
  reviewsCount: number;
  image: string;
  gallery: string[];
  providerName: string;
  cancellationText: string;
  safetyNote: string;
  highlights: string[];
  included: string[];
  slots: ActivitySlot[];
}

export const ACTIVITY_CATEGORY_META: Record<
  ActivityCategory,
  { label: string; labelBn: string; modeLabel: string }
> = {
  tours: { label: 'Tours & Activities', labelBn: 'ট্যুর ও অ্যাক্টিভিটি', modeLabel: 'Time Slot' },
  rides: { label: 'Rides & Jeeps', labelBn: 'রাইড ও জিপ', modeLabel: 'Departure' },
  boats: { label: 'Boats & Cruises', labelBn: 'নৌকা ও ক্রুজ', modeLabel: 'Departure' },
  tickets: { label: 'Entry Tickets', labelBn: 'প্রবেশ টিকিট', modeLabel: 'Entry Pass' },
};

export const ACTIVITIES_CATALOG: ActivityItem[] = [
  {
    slug: 'laboni-parasailing-bay',
    title: 'Tandem Parasailing over Bay of Bengal',
    titleBn: 'লাবণী প্যারাসেইলিং',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotSlug: 'laboni-beach',
    spotName: 'Laboni Beach',
    category: 'tours',
    bookingMode: 'TIME_SLOT',
    summary: 'Soar 300 ft above the shoreline with a pilot and beach launch.',
    description:
      'Take off directly from Laboni Beach on a smooth winch-assisted tandem flight overlooking the Bay of Bengal and Marine Drive coastline. Includes pre-flight harness check, life vest, and dry landing.',
    priceMinor: 250000,
    currency: 'BDT',
    priceUnitLabel: 'person',
    duration: '20 min total (10 min flight)',
    groupLimit: '1–4 flyers per slot',
    rating: 4.9,
    reviewsCount: 142,
    image: '/media/places/coxs_laboni.webp',
    gallery: ['/media/places/coxs_laboni.webp', '/media/places/coxs_beach_waves.webp'],
    providerName: 'Bay Sky Sports Cox’s',
    cancellationText: 'Free cancellation up to 6 hours before flight; weather reschedules anytime.',
    safetyNote: 'Flights pause automatically if coastal wind gusts exceed 22 knots.',
    highlights: [
      'Panoramic 300 ft coastal view over Laboni & Marine Drive',
      'Certified tandem safety harness & life jacket',
      'Zero swimming required — dry beach takeoff and landing',
    ],
    included: ['Safety briefing', 'Life vest & harness', 'Tandem flight'],
    slots: [
      { id: 'p-0930', time: '09:30', label: '09:30 AM · Calm Morning', remaining: 4 },
      { id: 'p-1130', time: '11:30', label: '11:30 AM · Bright Sea', remaining: 6 },
      { id: 'p-1530', time: '15:30', label: '03:30 PM · Golden Hour', remaining: 2, popular: true },
      { id: 'p-1645', time: '16:45', label: '04:45 PM · Sunset', remaining: 3, popular: true },
    ],
  },
  {
    slug: 'marine-drive-sunset-jeep',
    title: 'Marine Drive Open-Air Sunset Jeep',
    titleBn: 'মেরিন ড্রাইভ সানসেট জিপ',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotSlug: 'laboni-beach',
    spotName: 'Laboni Beach',
    category: 'rides',
    bookingMode: 'DEPARTURE',
    summary:
      '80 km coastal highway run from Laboni through Himchhari cliffs to Inani coral stones.',
    description:
      'Ride an open-top coastal 4x4 along the scenic Marine Drive with stops at Himchhari viewpoint, Patuartek, and Inani coral rocks during golden hour.',
    priceMinor: 180000,
    currency: 'BDT',
    priceUnitLabel: 'seat',
    duration: '3.5 hours round-trip',
    groupLimit: 'Up to 6 seats per jeep',
    rating: 4.8,
    reviewsCount: 98,
    image: '/media/places/coxs_himchari_coast.webp',
    gallery: ['/media/places/coxs_himchari_coast.webp', '/media/places/coxs_inani.webp'],
    providerName: 'Marine Drive Riders Co.',
    cancellationText: 'Free cancellation up to 12 hours before departure.',
    safetyNote: 'Seats have lap belts; bring a light windbreaker for the return ride after sunset.',
    highlights: [
      'Direct pickup from Laboni Beach & Sugandha Point',
      '3 scenic photo stops along Himchhari and Inani',
      'Fixed per-seat fare with no haggling',
    ],
    included: ['Open-air 4x4 seat', 'Fuel & tolls', 'Local driver-guide'],
    slots: [
      { id: 'm-0700', time: '07:00', label: '07:00 AM · Morning Breeze', remaining: 5 },
      { id: 'm-1430', time: '14:30', label: '02:30 PM · Sunset Run', remaining: 3, popular: true },
    ],
  },
  {
    slug: 'laboni-jet-ski-wave-run',
    title: 'Jet Ski & Banana Boat Wave Run',
    titleBn: 'জেট স্কি ও ব্যানানা বোট',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotSlug: 'laboni-beach',
    spotName: 'Laboni Beach',
    category: 'tours',
    bookingMode: 'TIME_SLOT',
    summary: 'Guided high-speed jet ski loop inside the marked coastal water zone.',
    description:
      'Ride solo or with an instructor on a 1100cc jet ski along the marked Laboni surf line. Life vests and quick throttle orientation included.',
    priceMinor: 120000,
    currency: 'BDT',
    priceUnitLabel: 'ride',
    duration: '15 minutes',
    groupLimit: '1–2 riders per craft',
    rating: 4.7,
    reviewsCount: 76,
    image: '/media/places/coxs_beach_waves.webp',
    gallery: ['/media/places/coxs_beach_waves.webp', '/media/places/coxs_laboni.webp'],
    providerName: 'Bay Sky Sports Cox’s',
    cancellationText: 'Free cancellation up to 4 hours before slot.',
    safetyNote: 'Life jacket mandatory; riders under 14 must pair with an instructor.',
    highlights: [
      'Marked surf-safe zone away from swimmers',
      'Instructor ride-along option for first-timers',
      'Quick 3-minute beachside orientation',
    ],
    included: ['Jet ski fuel', 'Impact life vest', 'Safety escort'],
    slots: [
      { id: 'j-1000', time: '10:00', label: '10:00 AM', remaining: 4 },
      { id: 'j-1200', time: '12:00', label: '12:00 PM', remaining: 5 },
      { id: 'j-1600', time: '16:00', label: '04:00 PM', remaining: 2, popular: true },
    ],
  },
  {
    slug: 'sugandha-sunset-catamaran',
    title: 'Sugandha Sunset Catamaran Cruise',
    titleBn: 'সুগন্ধা সানসেট ক্যাটামারান',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotSlug: 'sugandha-beach',
    spotName: 'Sugandha Beach',
    category: 'boats',
    bookingMode: 'DEPARTURE',
    summary: 'Calm coastal sail off Sugandha Point with acoustic music and fresh coconut water.',
    description:
      'Step aboard a stable twin-hull catamaran from Sugandha jetty for a relaxed 90-minute evening sail watching the sun drop below the Bay.',
    priceMinor: 95000,
    currency: 'BDT',
    priceUnitLabel: 'person',
    duration: '90 minutes',
    groupLimit: 'Up to 16 guests',
    rating: 4.8,
    reviewsCount: 64,
    image: '/media/places/coxs_sugandha.webp',
    gallery: ['/media/places/coxs_sugandha.webp', '/media/places/coxs_beach_waves.webp'],
    providerName: 'Cox’s Sail & Tide',
    cancellationText: 'Full refund up to 6 hours before departure.',
    safetyNote: 'Subject to Bay tide clearance; life jackets provided for all guests.',
    highlights: [
      'Twin-hull stability with shaded deck seating',
      'Complimentary green coconut & light snacks',
      'Unobstructed sunset horizon views',
    ],
    included: ['90-min sail', 'Life jacket', 'Coconut water'],
    slots: [
      { id: 'c-1615', time: '16:15', label: '04:15 PM · Sunset Sail', remaining: 7, popular: true },
    ],
  },
  {
    slug: 'himchhari-park-waterfall-entry',
    title: 'Himchhari National Park & Hilltop Entry',
    titleBn: 'হিমছড়ি ন্যাশনাল পার্ক টিকিট',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotSlug: 'himchari',
    spotName: 'Himchhari',
    category: 'tickets',
    bookingMode: 'ENTRY',
    summary: 'Skip-the-line QR entry pass for the hilltop viewpoint stair trail and waterfall.',
    description:
      'Walk the forested steps up to Himchhari’s famous sea-facing ridge and seasonal waterfall. Present your Coastline QR pass at the main gate.',
    priceMinor: 10000,
    currency: 'BDT',
    priceUnitLabel: 'ticket',
    duration: '1–2 hours self-guided',
    groupLimit: 'Up to 10 tickets per order',
    rating: 4.6,
    reviewsCount: 210,
    image: '/media/places/coxs_himchari_aerial.webp',
    gallery: ['/media/places/coxs_himchari_aerial.webp', '/media/places/coxs_himchari_coast.webp'],
    providerName: 'Himchhari Eco Gate Desk',
    cancellationText: 'Free cancellation anytime before gate check-in.',
    safetyNote: 'Steps can be damp after rain; wear grippy walking shoes.',
    highlights: [
      'Instant QR ticket at the Marine Drive gate',
      'Panoramic hill-to-ocean ridge viewpoint',
      'Access to the waterfall & shaded forest trail',
    ],
    included: ['Park gate entry', 'Viewpoint trail access'],
    slots: [
      { id: 'h-0800', time: '08:00', label: '08:00 AM – 12:00 PM · Morning', remaining: 40 },
      { id: 'h-1200', time: '12:00', label: '12:00 PM – 04:00 PM · Afternoon', remaining: 35 },
      {
        id: 'h-1600',
        time: '16:00',
        label: '04:00 PM – 05:30 PM · Golden Hour',
        remaining: 18,
        popular: true,
      },
    ],
  },
  {
    slug: 'inani-coral-kayaking',
    title: 'Inani Coral Reef Guided Kayaking',
    titleBn: 'ইনানী কোরাল কায়াকিং',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotSlug: 'inani-coral-beach',
    spotName: 'Inani Beach',
    category: 'tours',
    bookingMode: 'TIME_SLOT',
    summary: 'Paddle clear low-tide pools around Inani’s ancient coral boulders.',
    description:
      'Explore calm coastal channels at Inani Beach in sit-on-top tandem or solo kayaks with an experienced beach guide.',
    priceMinor: 80000,
    currency: 'BDT',
    priceUnitLabel: 'person',
    duration: '45 minutes',
    groupLimit: '1–6 paddlers per slot',
    rating: 4.8,
    reviewsCount: 53,
    image: '/media/places/coxs_inani.webp',
    gallery: ['/media/places/coxs_inani.webp', '/media/places/coxs_himchari_coast.webp'],
    providerName: 'Inani Tide Adventures',
    cancellationText: 'Free cancellation up to 6 hours before slot.',
    safetyNote: 'Dry bags for phones included; water shoes recommended near coral rocks.',
    highlights: [
      'Calm reef-sheltered paddling',
      'Waterproof phone pouch included',
      'Beginner-friendly sit-on-top kayaks',
    ],
    included: ['Kayak & paddle', 'Life vest', 'Waterproof pouch', 'Guide'],
    slots: [
      {
        id: 'i-0830',
        time: '08:30',
        label: '08:30 AM · Low Tide Clear',
        remaining: 6,
        popular: true,
      },
      { id: 'i-1500', time: '15:00', label: '03:00 PM · Afternoon', remaining: 4 },
    ],
  },
  {
    slug: 'ratargul-swamp-boat',
    title: 'Ratargul Swamp Forest Country Boat',
    titleBn: 'রাতারগুল জলারবন নৌকা ভ্রমণ',
    destinationSlug: 'sylhet',
    destinationName: 'Sylhet',
    spotSlug: 'ratargul',
    spotName: 'Ratargul',
    category: 'boats',
    bookingMode: 'DEPARTURE',
    summary: 'Quiet hand-paddled wooden boat through Bangladesh’s freshwater swamp canopy.',
    description:
      'Glide silently beneath submerged koroch and hijol trees in a traditional wooden boat with a local oarsman, including a stop at the forest watchtower.',
    priceMinor: 75000,
    currency: 'BDT',
    priceUnitLabel: 'boat (up to 5)',
    duration: '1.5 hours',
    groupLimit: 'Up to 5 guests per boat',
    rating: 4.9,
    reviewsCount: 184,
    image: '/media/places/sylhet_ratargul_boats.webp',
    gallery: [
      '/media/places/sylhet_ratargul_boats.webp',
      '/media/places/sylhet_ratargul_aerial.webp',
    ],
    providerName: 'Ratargul Boatmen Guild',
    cancellationText: 'Free cancellation up to 6 hours before departure.',
    safetyNote: 'No engine boats inside the swamp; keep voices low to spot kingfishers & monkeys.',
    highlights: [
      'Private hand-paddled wooden country boat',
      'Watchtower canopy stop included',
      'Life jackets & rain umbrellas onboard',
    ],
    included: ['Private boat & oarsman', 'Life jackets', 'Watchtower stop'],
    slots: [
      {
        id: 'r-0800',
        time: '08:00',
        label: '08:00 AM · Mist & Birds',
        remaining: 8,
        popular: true,
      },
      { id: 'r-1030', time: '10:30', label: '10:30 AM · Morning', remaining: 10 },
      { id: 'r-1430', time: '14:30', label: '02:30 PM · Afternoon', remaining: 6 },
    ],
  },
  {
    slug: 'jaflong-zero-point-tour',
    title: 'Jaflong Zero-Point & Waterfall Tour',
    titleBn: 'জাফলং জিরো-পয়েন্ট ট্যুর',
    destinationSlug: 'sylhet',
    destinationName: 'Sylhet',
    spotSlug: 'jaflong',
    spotName: 'Jaflong',
    category: 'tours',
    bookingMode: 'TIME_SLOT',
    summary: 'Guided river crossing to Sangrampunji Waterfall, stone beds & Khasi village trail.',
    description:
      'Cross the emerald Piyain River by boat with a local guide to explore the rolling stone beds, Sangrampunji Waterfall, and Khasi betel-leaf gardens.',
    priceMinor: 110000,
    currency: 'BDT',
    priceUnitLabel: 'person',
    duration: '3 hours',
    groupLimit: '2–8 guests',
    rating: 4.7,
    reviewsCount: 89,
    image: '/media/places/sylhet_jaflong.webp',
    gallery: ['/media/places/sylhet_jaflong.webp', '/media/places/sylhet_bichanakandi.webp'],
    providerName: 'Sylhet Valley Trails',
    cancellationText: 'Free cancellation up to 12 hours before start.',
    safetyNote: 'Do not cross marked border buoys on the Piyain River.',
    highlights: [
      'Round-trip Piyain River boat crossing',
      'Sangrampunji Waterfall & tea garden walk',
      'Verified local Khasi community guide',
    ],
    included: ['River boat crossing', 'Local guide', 'Bottled water'],
    slots: [
      { id: 'jf-0900', time: '09:00', label: '09:00 AM · Morning', remaining: 6 },
      { id: 'jf-1330', time: '13:30', label: '01:30 PM · Afternoon', remaining: 5 },
    ],
  },
  {
    slug: 'kaptai-lake-shuvolong-boat',
    title: 'Kaptai Lake & Shuvolong Waterfall Cruise',
    titleBn: 'কাপ্তাই হ্রদ ও শুভলং বোট ট্রিপ',
    destinationSlug: 'rangamati',
    destinationName: 'Rangamati',
    spotSlug: 'kaptai-lake',
    spotName: 'Kaptai Lake',
    category: 'boats',
    bookingMode: 'DEPARTURE',
    summary: 'Scenic hill-lake cruise past Hanging Bridge, Shuvolong Waterfall & tribal islands.',
    description:
      'Board a shaded engine boat at Reserve Bazar ghat for a half-day voyage across emerald Kaptai Lake with stops at Shuvolong Waterfall and lakeside viewpoints.',
    priceMinor: 120000,
    currency: 'BDT',
    priceUnitLabel: 'seat',
    duration: '4 hours',
    groupLimit: 'Up to 12 seats per boat',
    rating: 4.9,
    reviewsCount: 115,
    image: '/media/places/rangamati_kaptai_lake.webp',
    gallery: [
      '/media/places/rangamati_kaptai_lake.webp',
      '/media/places/rangamati_hanging_bridge.webp',
    ],
    providerName: 'Kaptai Lake Cruisers',
    cancellationText: 'Free cancellation up to 12 hours before departure.',
    safetyNote: 'Life jackets stored under every bench; shaded canopy protects from midday sun.',
    highlights: [
      'Stops at Shuvolong Waterfall & Hanging Bridge',
      'Cushioned shaded deck seating',
      'Hill-lake photography viewpoints',
    ],
    included: ['4-hour lake cruise', 'Life jacket', 'Ghat boarding'],
    slots: [
      {
        id: 'kp-0900',
        time: '09:00',
        label: '09:00 AM · Morning Departure',
        remaining: 7,
        popular: true,
      },
      { id: 'kp-1330', time: '13:30', label: '01:30 PM · Afternoon Cruise', remaining: 9 },
    ],
  },
  {
    slug: 'sajek-sunrise-chander-gari',
    title: 'Sajek Valley Sunrise Chander Gari Jeep',
    titleBn: 'সাজেক ভ্যালি চাঁদের গাড়ি',
    destinationSlug: 'rangamati',
    destinationName: 'Rangamati',
    spotSlug: 'sajek',
    spotName: 'Sajek',
    category: 'rides',
    bookingMode: 'DEPARTURE',
    summary: 'Iconic hill-track 4x4 convoy ride to Ruilui Para & Konglak cloud viewpoints.',
    description:
      'Travel the winding mountain ridge in a classic Chander Gari 4x4 with an experienced hill driver, timed for the early morning cloud sea.',
    priceMinor: 320000,
    currency: 'BDT',
    priceUnitLabel: 'seat',
    duration: 'Full-day round-trip',
    groupLimit: 'Up to 10 seats per jeep',
    rating: 4.8,
    reviewsCount: 131,
    image: '/media/places/rangamati_sajek.webp',
    gallery: ['/media/places/rangamati_sajek.webp', '/media/places/rangamati_kaptai_islands.webp'],
    providerName: 'Hilltrack Chander Gari',
    cancellationText: 'Free cancellation up to 24 hours before departure.',
    safetyNote: 'Follows official Baghaichhari army escort convoy schedule.',
    highlights: [
      'Experienced hill-route 4x4 driver',
      'Convoy-timed departure for cloud-sea sunrise',
      'Stops at Ruilui Para & Konglak trailhead',
    ],
    included: ['4x4 Chander Gari seat', 'Hill permit coordination', 'Driver'],
    slots: [
      {
        id: 'sj-0600',
        time: '06:00',
        label: '06:00 AM · Morning Convoy',
        remaining: 4,
        popular: true,
      },
      { id: 'sj-1030', time: '10:30', label: '10:30 AM · Midday Convoy', remaining: 6 },
    ],
  },
];

export function getActivityBySlug(slug: string): ActivityItem | undefined {
  return ACTIVITIES_CATALOG.find((item) => item.slug === slug);
}

export function getActivitiesForDestination(destSlug: string): ActivityItem[] {
  const normalized = destSlug === 'coxs' ? 'coxs-bazar' : destSlug;
  return ACTIVITIES_CATALOG.filter((item) => item.destinationSlug === normalized);
}

export function getActivitiesForSpot(destSlug: string, spotSlug: string): ActivityItem[] {
  const normalized = destSlug === 'coxs' ? 'coxs-bazar' : destSlug;
  return ACTIVITIES_CATALOG.filter(
    (item) =>
      item.destinationSlug === normalized &&
      (item.spotSlug === spotSlug ||
        item.spotSlug.includes(spotSlug) ||
        spotSlug.includes(item.spotSlug)),
  );
}

export function getActivitiesByCategory(
  category: ActivityCategory,
  destSlug?: string,
  spotSlug?: string,
): ActivityItem[] {
  return ACTIVITIES_CATALOG.filter((item) => {
    if (item.category !== category) return false;
    if (destSlug) {
      const normalized = destSlug === 'coxs' ? 'coxs-bazar' : destSlug;
      if (item.destinationSlug !== normalized) return false;
    }
    if (spotSlug) {
      const matchSpot =
        item.spotSlug === spotSlug ||
        item.spotSlug.includes(spotSlug) ||
        spotSlug.includes(item.spotSlug);
      if (!matchSpot) return false;
    }
    return true;
  });
}

export function getActivityCountsForSpot(
  destSlug: string,
  spotSlug: string,
): Record<ActivityCategory, number> {
  const list = getActivitiesForSpot(destSlug, spotSlug);
  return {
    tours: list.filter((i) => i.category === 'tours').length,
    rides: list.filter((i) => i.category === 'rides').length,
    boats: list.filter((i) => i.category === 'boats').length,
    tickets: list.filter((i) => i.category === 'tickets').length,
  };
}

export function listingTypeToActivityCategory(type: ListingSummaryDto['type']): ActivityCategory {
  if (type === 'BOAT') return 'boats';
  if (type === 'RIDE') return 'rides';
  if (type === 'TICKET') return 'tickets';
  return 'tours';
}

/** Maps a live `GET /listings` item into the card/detail shape used by activities UI. */
export function listingSummaryToActivityItem(listing: ListingSummaryDto): ActivityItem {
  const staticMatch = getActivityBySlug(listing.slug);
  const attrs = (listing.attributes ?? {}) as {
    highlights?: string[];
    included?: string[];
    safetyNote?: string;
    duration?: string;
    groupLimit?: string;
  };
  const category = listingTypeToActivityCategory(listing.type);
  const bookingMode: ActivityBookingMode =
    listing.bookingMode === 'DEPARTURE' || listing.bookingMode === 'ENTRY'
      ? listing.bookingMode
      : 'TIME_SLOT';

  return {
    slug: listing.slug,
    title: listing.title,
    titleBn: listing.titleBn ?? staticMatch?.titleBn ?? listing.title,
    destinationSlug: (listing.destinationSlug as ActivityItem['destinationSlug']) ?? 'coxs-bazar',
    destinationName: listing.destinationName,
    spotSlug: listing.spotSlug ?? staticMatch?.spotSlug ?? '',
    spotName: listing.spotName ?? staticMatch?.spotName ?? listing.destinationName,
    category,
    bookingMode,
    summary: listing.summary,
    description: staticMatch?.description ?? listing.summary,
    priceMinor: listing.fromPriceMinor,
    currency: 'BDT',
    priceUnitLabel:
      bookingMode === 'ENTRY'
        ? 'ticket'
        : bookingMode === 'DEPARTURE'
          ? 'seat'
          : (staticMatch?.priceUnitLabel ?? 'person'),
    duration: attrs.duration ?? staticMatch?.duration ?? 'Scheduled session',
    groupLimit: attrs.groupLimit ?? staticMatch?.groupLimit ?? 'Small group',
    rating: listing.ratingAvg || staticMatch?.rating || 4.8,
    reviewsCount: listing.ratingCount || staticMatch?.reviewsCount || 0,
    image: listing.featuredImage ?? staticMatch?.image ?? '/media/places/coxs_laboni.webp',
    gallery: staticMatch?.gallery ?? [listing.featuredImage ?? '/media/places/coxs_laboni.webp'],
    providerName: listing.providerName,
    cancellationText:
      staticMatch?.cancellationText ?? 'Free cancellation up to 6 hours before the start time.',
    safetyNote:
      attrs.safetyNote ??
      staticMatch?.safetyNote ??
      'Follow the operator’s safety briefing at check-in.',
    highlights: Array.isArray(attrs.highlights)
      ? attrs.highlights
      : (staticMatch?.highlights ?? []),
    included: Array.isArray(attrs.included) ? attrs.included : (staticMatch?.included ?? []),
    slots: staticMatch?.slots ?? [],
  };
}

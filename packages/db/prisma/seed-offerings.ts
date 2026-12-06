import type { PrismaClient, BookingMode, ListingType, OfferingPriceUnit } from '@prisma/client';

interface SeedActivityDef {
  slug: string;
  publicId: string;
  destinationSlug: string;
  spotSlug: string;
  type: ListingType;
  bookingMode: BookingMode;
  title: string;
  titleBn: string;
  summary: string;
  description: string;
  priceMinor: number;
  priceUnit: OfferingPriceUnit;
  durationMinutes: number;
  capacity: number;
  maxQty: number;
  ratingAvg: number;
  ratingCount: number;
  images: string[];
  providerName: string;
  startTimes: string[];
  attributes: Record<string, unknown>;
}

const SEED_ACTIVITIES: SeedActivityDef[] = [
  {
    slug: 'laboni-parasailing-bay',
    publicId: 'lst_laboni_parasail',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'laboni-beach',
    type: 'ACTIVITY',
    bookingMode: 'TIME_SLOT',
    title: 'Tandem Parasailing over Bay of Bengal',
    titleBn: 'লাবণী প্যারাসেইলিং',
    summary: 'Soar 300 ft above the shoreline with a certified tandem pilot and beach launch.',
    description:
      'Take off directly from Laboni Beach on a smooth winch-assisted tandem flight overlooking the Bay of Bengal and Marine Drive coastline.',
    priceMinor: 250000,
    priceUnit: 'PER_PERSON',
    durationMinutes: 20,
    capacity: 6,
    maxQty: 4,
    ratingAvg: 4.9,
    ratingCount: 142,
    images: ['/media/places/coxs_laboni.webp', '/media/places/coxs_beach_waves.webp'],
    providerName: "Bay Sky Sports Cox's",
    startTimes: ['09:30', '11:30', '15:30', '16:45'],
    attributes: {
      highlights: [
        'Panoramic 300 ft coastal view over Laboni & Marine Drive',
        'Certified tandem safety harness & life jacket',
        'Zero swimming required — dry beach takeoff and landing',
      ],
      included: ['Safety briefing', 'Life vest & harness', 'Tandem flight'],
      safetyNote: 'Flights pause automatically if coastal wind gusts exceed 22 knots.',
    },
  },
  {
    slug: 'marine-drive-sunset-jeep',
    publicId: 'lst_marine_drive_jeep',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'laboni-beach',
    type: 'RIDE',
    bookingMode: 'DEPARTURE',
    title: 'Marine Drive Open-Air Sunset Jeep',
    titleBn: 'মেরিন ড্রাইভ সানসেট জিপ',
    summary:
      '80 km coastal highway run from Laboni through Himchhari cliffs to Inani coral stones.',
    description:
      'Ride an open-top coastal 4x4 along the scenic Marine Drive with stops at Himchhari viewpoint, Patuartek, and Inani coral rocks during golden hour.',
    priceMinor: 180000,
    priceUnit: 'PER_SEAT',
    durationMinutes: 210,
    capacity: 6,
    maxQty: 6,
    ratingAvg: 4.8,
    ratingCount: 98,
    images: ['/media/places/coxs_himchari_coast.webp', '/media/places/coxs_inani.webp'],
    providerName: 'Marine Drive Riders Co.',
    startTimes: ['07:00', '14:30'],
    attributes: {
      highlights: [
        'Direct pickup from Laboni Beach & Sugandha Point',
        '3 scenic photo stops along Himchhari and Inani',
        'Fixed per-seat fare with no haggling',
      ],
      included: ['Open-air 4x4 seat', 'Fuel & tolls', 'Local driver-guide'],
      safetyNote:
        'Seats have lap belts; bring a light windbreaker for the return ride after sunset.',
    },
  },
  {
    slug: 'laboni-jet-ski-wave-run',
    publicId: 'lst_laboni_jetski',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'laboni-beach',
    type: 'ACTIVITY',
    bookingMode: 'TIME_SLOT',
    title: 'Jet Ski & Banana Boat Wave Run',
    titleBn: 'জেট স্কি ও ব্যানানা বোট',
    summary: 'Guided high-speed jet ski loop inside the marked coastal water zone.',
    description:
      'Ride solo or with an instructor on a 1100cc jet ski along the marked Laboni surf line. Life vests and quick throttle orientation included.',
    priceMinor: 120000,
    priceUnit: 'PER_BOOKING',
    durationMinutes: 15,
    capacity: 5,
    maxQty: 2,
    ratingAvg: 4.7,
    ratingCount: 76,
    images: ['/media/places/coxs_beach_waves.webp', '/media/places/coxs_laboni.webp'],
    providerName: "Bay Sky Sports Cox's",
    startTimes: ['10:00', '12:00', '16:00'],
    attributes: {
      highlights: [
        'Marked surf-safe zone away from swimmers',
        'Instructor ride-along option for first-timers',
      ],
      included: ['Jet ski fuel', 'Impact life vest', 'Safety escort'],
      safetyNote: 'Life jacket mandatory; riders under 14 must pair with an instructor.',
    },
  },
  {
    slug: 'sugandha-sunset-catamaran',
    publicId: 'lst_sugandha_catamaran',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'sugandha-beach',
    type: 'BOAT',
    bookingMode: 'DEPARTURE',
    title: 'Sugandha Sunset Catamaran Cruise',
    titleBn: 'সুগন্ধা সানসেট ক্যাটামারান',
    summary: 'Calm coastal sail off Sugandha Point with acoustic music and fresh coconut water.',
    description:
      'Step aboard a stable twin-hull catamaran from Sugandha jetty for a relaxed 90-minute evening sail watching the sun drop below the Bay.',
    priceMinor: 95000,
    priceUnit: 'PER_PERSON',
    durationMinutes: 90,
    capacity: 16,
    maxQty: 8,
    ratingAvg: 4.8,
    ratingCount: 64,
    images: ['/media/places/coxs_sugandha.webp', '/media/places/coxs_beach_waves.webp'],
    providerName: "Cox's Sail & Tide",
    startTimes: ['16:15'],
    attributes: {
      highlights: ['Twin-hull stability', 'Complimentary green coconut', 'Sunset horizon views'],
      included: ['90-min sail', 'Life jacket', 'Coconut water'],
      safetyNote: 'Subject to Bay tide clearance; life jackets provided for all guests.',
    },
  },
  {
    slug: 'himchhari-park-waterfall-entry',
    publicId: 'lst_himchhari_entry',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'himchari',
    type: 'TICKET',
    bookingMode: 'ENTRY',
    title: 'Himchhari National Park & Hilltop Entry',
    titleBn: 'হিমছড়ি ন্যাশনাল পার্ক টিকিট',
    summary: 'Skip-the-line QR entry pass for the hilltop viewpoint stair trail and waterfall.',
    description:
      'Walk the forested steps up to Himchhari’s famous sea-facing ridge and seasonal waterfall. Present your Coastline QR pass at the main gate.',
    priceMinor: 10000,
    priceUnit: 'PER_TICKET',
    durationMinutes: 120,
    capacity: 40,
    maxQty: 10,
    ratingAvg: 4.6,
    ratingCount: 210,
    images: ['/media/places/coxs_himchari_aerial.webp', '/media/places/coxs_himchari_coast.webp'],
    providerName: 'Himchhari Eco Gate Desk',
    startTimes: ['08:00', '12:00', '16:00'],
    attributes: {
      highlights: ['Instant QR ticket', 'Panoramic ridge viewpoint', 'Waterfall trail access'],
      included: ['Park gate entry', 'Viewpoint trail access'],
      safetyNote: 'Steps can be damp after rain; wear grippy walking shoes.',
    },
  },
  {
    slug: 'inani-coral-kayaking',
    publicId: 'lst_inani_kayaking',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'inani-coral-beach',
    type: 'TOUR',
    bookingMode: 'TIME_SLOT',
    title: 'Inani Coral Reef Guided Kayaking',
    titleBn: 'ইনানী কোরাল কায়াকিং',
    summary: 'Paddle clear low-tide pools around Inani’s ancient coral boulders.',
    description:
      'Explore calm coastal channels at Inani Beach in sit-on-top tandem or solo kayaks with an experienced beach guide.',
    priceMinor: 80000,
    priceUnit: 'PER_PERSON',
    durationMinutes: 45,
    capacity: 6,
    maxQty: 6,
    ratingAvg: 4.8,
    ratingCount: 53,
    images: ['/media/places/coxs_inani.webp', '/media/places/coxs_himchari_coast.webp'],
    providerName: 'Inani Tide Adventures',
    startTimes: ['08:30', '15:00'],
    attributes: {
      highlights: ['Calm reef-sheltered paddling', 'Waterproof phone pouch included'],
      included: ['Kayak & paddle', 'Life vest', 'Waterproof pouch', 'Guide'],
      safetyNote: 'Dry bags for phones included; water shoes recommended near coral rocks.',
    },
  },
  {
    slug: 'ratargul-swamp-boat',
    publicId: 'lst_ratargul_boat',
    destinationSlug: 'sylhet',
    spotSlug: 'ratargul',
    type: 'BOAT',
    bookingMode: 'DEPARTURE',
    title: 'Ratargul Swamp Forest Country Boat',
    titleBn: 'রাতারগুল জলারবন নৌকা ভ্রমণ',
    summary: 'Quiet hand-paddled wooden boat through Bangladesh’s freshwater swamp canopy.',
    description:
      'Glide silently beneath submerged koroch and hijol trees in a traditional wooden boat with a local oarsman, including a stop at the forest watchtower.',
    priceMinor: 75000,
    priceUnit: 'PER_BOOKING',
    durationMinutes: 90,
    capacity: 10,
    maxQty: 4,
    ratingAvg: 4.9,
    ratingCount: 184,
    images: [
      '/media/places/sylhet_ratargul_boats.webp',
      '/media/places/sylhet_ratargul_aerial.webp',
    ],
    providerName: 'Ratargul Boatmen Guild',
    startTimes: ['08:00', '10:30', '14:30'],
    attributes: {
      highlights: ['Private hand-paddled wooden boat', 'Watchtower canopy stop'],
      included: ['Private boat & oarsman', 'Life jackets', 'Watchtower stop'],
      safetyNote: 'No engine boats inside the swamp; keep voices low to spot wildlife.',
    },
  },
  {
    slug: 'jaflong-zero-point-tour',
    publicId: 'lst_jaflong_tour',
    destinationSlug: 'sylhet',
    spotSlug: 'jaflong',
    type: 'TOUR',
    bookingMode: 'TIME_SLOT',
    title: 'Jaflong Zero-Point & Waterfall Tour',
    titleBn: 'জাফলং জিরো-পয়েন্ট ট্যুর',
    summary: 'Guided river crossing to Sangrampunji Waterfall, stone beds & Khasi village trail.',
    description:
      'Cross the emerald Piyain River by boat with a local guide to explore the rolling stone beds, Sangrampunji Waterfall, and Khasi betel-leaf gardens.',
    priceMinor: 110000,
    priceUnit: 'PER_PERSON',
    durationMinutes: 180,
    capacity: 8,
    maxQty: 8,
    ratingAvg: 4.7,
    ratingCount: 89,
    images: ['/media/places/sylhet_jaflong.webp', '/media/places/sylhet_bichanakandi.webp'],
    providerName: 'Sylhet Valley Trails',
    startTimes: ['09:00', '13:30'],
    attributes: {
      highlights: ['Round-trip Piyain River boat crossing', 'Sangrampunji Waterfall walk'],
      included: ['River boat crossing', 'Local guide', 'Bottled water'],
      safetyNote: 'Do not cross marked border buoys on the Piyain River.',
    },
  },
  {
    slug: 'kaptai-lake-shuvolong-boat',
    publicId: 'lst_kaptai_boat',
    destinationSlug: 'rangamati',
    spotSlug: 'kaptai-lake',
    type: 'BOAT',
    bookingMode: 'DEPARTURE',
    title: 'Kaptai Lake & Shuvolong Waterfall Cruise',
    titleBn: 'কাপ্তাই হ্রদ ও শুভলং বোট ট্রিপ',
    summary: 'Scenic hill-lake cruise past Hanging Bridge, Shuvolong Waterfall & tribal islands.',
    description:
      'Board a shaded engine boat at Reserve Bazar ghat for a half-day voyage across emerald Kaptai Lake with stops at Shuvolong Waterfall and lakeside viewpoints.',
    priceMinor: 120000,
    priceUnit: 'PER_SEAT',
    durationMinutes: 240,
    capacity: 12,
    maxQty: 8,
    ratingAvg: 4.9,
    ratingCount: 115,
    images: [
      '/media/places/rangamati_kaptai_lake.webp',
      '/media/places/rangamati_hanging_bridge.webp',
    ],
    providerName: 'Kaptai Lake Cruisers',
    startTimes: ['09:00', '13:30'],
    attributes: {
      highlights: ['Stops at Shuvolong Waterfall & Hanging Bridge', 'Shaded deck seating'],
      included: ['4-hour lake cruise', 'Life jacket', 'Ghat boarding'],
      safetyNote: 'Life jackets stored under every bench.',
    },
  },
  {
    slug: 'sajek-sunrise-chander-gari',
    publicId: 'lst_sajek_jeep',
    destinationSlug: 'rangamati',
    spotSlug: 'sajek',
    type: 'RIDE',
    bookingMode: 'DEPARTURE',
    title: 'Sajek Valley Sunrise Chander Gari Jeep',
    titleBn: 'সাজেক ভ্যালি চাঁদের গাড়ি',
    summary: 'Iconic hill-track 4x4 convoy ride to Ruilui Para & Konglak cloud viewpoints.',
    description:
      'Travel the winding mountain ridge in a classic Chander Gari 4x4 with an experienced hill driver, timed for the early morning cloud sea.',
    priceMinor: 320000,
    priceUnit: 'PER_SEAT',
    durationMinutes: 480,
    capacity: 10,
    maxQty: 6,
    ratingAvg: 4.8,
    ratingCount: 131,
    images: ['/media/places/rangamati_sajek.webp', '/media/places/rangamati_kaptai_islands.webp'],
    providerName: 'Hilltrack Chander Gari',
    startTimes: ['06:00', '10:30'],
    attributes: {
      highlights: ['Experienced hill-route 4x4 driver', 'Convoy-timed departure for sunrise'],
      included: ['4x4 Chander Gari seat', 'Hill permit coordination', 'Driver'],
      safetyNote: 'Follows official Baghaichhari army escort convoy schedule.',
    },
  },
  {
    slug: 'lawachara-eco-park-entry',
    publicId: 'lst_lawachara_entry',
    destinationSlug: 'sylhet',
    spotSlug: 'ratargul',
    type: 'TICKET',
    bookingMode: 'ENTRY',
    title: 'Ratargul & Sylhet Eco-Trail Entry Pass',
    titleBn: 'রাতারগুল ও সিলেট ইকো-ট্রেইল এন্ট্রি পাস',
    summary: 'Timed QR entry pass for the freshwater swamp boardwalk and watchtower trail.',
    description:
      'Skip the gate queue at Ratargul Swamp Forest with a timed entry pass for the forest boardwalk, canopy watchtower, and visitor briefing centre.',
    priceMinor: 10000,
    priceUnit: 'PER_TICKET',
    durationMinutes: 120,
    capacity: 30,
    maxQty: 10,
    ratingAvg: 4.7,
    ratingCount: 112,
    images: [
      '/media/places/sylhet_ratargul_aerial.webp',
      '/media/places/sylhet_ratargul_boats.webp',
    ],
    providerName: 'Sylhet Eco Gate Desk',
    startTimes: ['08:00', '11:30', '15:00'],
    attributes: {
      highlights: ['Instant QR gate pass', 'Watchtower & boardwalk access', 'Guided eco briefing'],
      included: ['Eco-trail entry', 'Watchtower access'],
      safetyNote: 'Stay on marked boardwalk planks and carry out all plastic bottles.',
    },
  },
  {
    slug: 'sylhet-tea-garden-jeep',
    publicId: 'lst_sylhet_jeep',
    destinationSlug: 'sylhet',
    spotSlug: 'jaflong',
    type: 'RIDE',
    bookingMode: 'DEPARTURE',
    title: 'Sylhet Tea Estate & Jaflong Open Jeep',
    titleBn: 'সিলেট চা বাগান ও জাফলং জিপ রাইড',
    summary: 'Scheduled open-top 4x4 seat linking Sylhet tea slopes with Jaflong viewpoints.',
    description:
      'Travel comfortably through rolling green tea estates to Jaflong stone beds in a shared open-top 4x4 with fixed per-seat pricing and scheduled departures.',
    priceMinor: 150000,
    priceUnit: 'PER_SEAT',
    durationMinutes: 240,
    capacity: 6,
    maxQty: 6,
    ratingAvg: 4.8,
    ratingCount: 74,
    images: ['/media/places/sylhet_tea.webp', '/media/places/sylhet_jaflong.webp'],
    providerName: 'Sylhet Valley Trails',
    startTimes: ['07:30', '14:00'],
    attributes: {
      highlights: ['Tea garden ridge photo stops', 'Fixed per-seat fare', 'Local hill driver'],
      included: ['4x4 seat', 'Fuel & parking', 'Tea estate stop'],
      safetyNote: 'Keep arms inside the roll cage on narrow estate bends.',
    },
  },
  {
    slug: 'bichanakandi-river-kayak',
    publicId: 'lst_bichanakandi_kayak',
    destinationSlug: 'sylhet',
    spotSlug: 'bichanakandi',
    type: 'ACTIVITY',
    bookingMode: 'TIME_SLOT',
    title: 'Bichanakandi Shallow River Kayaking',
    titleBn: 'বিছানাকান্দি নদী কায়াকিং',
    summary: 'Paddle crystal-clear foothill streams beside the Meghalaya boulder beds.',
    description:
      'Guided 45-minute sit-on-top kayak session in the calm shallow channels of Bichanakandi with life vests and dry bags included.',
    priceMinor: 90000,
    priceUnit: 'PER_PERSON',
    durationMinutes: 45,
    capacity: 8,
    maxQty: 6,
    ratingAvg: 4.8,
    ratingCount: 61,
    images: ['/media/places/sylhet_bichanakandi.webp', '/media/places/sylhet_jaflong.webp'],
    providerName: 'Sylhet Valley Trails',
    startTimes: ['09:00', '12:00', '15:00'],
    attributes: {
      highlights: ['Clear foothill water', 'Beginner-friendly calm channel', 'Dry bag included'],
      included: ['Kayak & paddle', 'Life jacket', 'Safety guide'],
      safetyNote: 'Avoid deep boulder rapids during heavy monsoon flow.',
    },
  },
  {
    slug: 'kaptai-eco-park-entry',
    publicId: 'lst_kaptai_eco_entry',
    destinationSlug: 'rangamati',
    spotSlug: 'hanging-bridge',
    type: 'TICKET',
    bookingMode: 'ENTRY',
    title: 'Kaptai Eco-Park & Hanging Bridge Pass',
    titleBn: 'কাপ্তাই ইকো-পার্ক ও ঝুলন্ত সেতু টিকিট',
    summary: 'Combined QR entry ticket for the Hanging Bridge promenade and lakeside forest park.',
    description:
      'Enter Rangamati’s iconic Hanging Bridge viewpoint and shaded lakeside eco-park trails with a single QR pass scanned at the main gate.',
    priceMinor: 8000,
    priceUnit: 'PER_TICKET',
    durationMinutes: 120,
    capacity: 40,
    maxQty: 10,
    ratingAvg: 4.7,
    ratingCount: 165,
    images: [
      '/media/places/rangamati_hanging_bridge.webp',
      '/media/places/rangamati_kaptai_lake.webp',
    ],
    providerName: 'Kaptai Eco Gate Desk',
    startTimes: ['08:00', '12:00', '15:30'],
    attributes: {
      highlights: ['Instant QR gate pass', 'Hanging Bridge access', 'Lakeside picnic trails'],
      included: ['Eco-park entry', 'Hanging Bridge walkway'],
      safetyNote: 'Do not lean over bridge cables during peak afternoon crowds.',
    },
  },
  {
    slug: 'rangamati-tribal-village-tour',
    publicId: 'lst_rangamati_tour',
    destinationSlug: 'rangamati',
    spotSlug: 'shuvolong',
    type: 'TOUR',
    bookingMode: 'TIME_SLOT',
    title: 'Shuvolong & Hill Village Guided Tour',
    titleBn: 'শুভলং ও পাহাড়ি গ্রাম গাইডেড ট্যুর',
    summary: 'Half-day guided walk through lakeside weaving workshops, viewpoints, and Shuvolong.',
    description:
      'Discover Rangamati’s hill culture with a local guide visiting handloom stalls, lakeside monasteries, and the Shuvolong gorge trail.',
    priceMinor: 130000,
    priceUnit: 'PER_PERSON',
    durationMinutes: 180,
    capacity: 10,
    maxQty: 6,
    ratingAvg: 4.8,
    ratingCount: 77,
    images: [
      '/media/places/rangamati_kaptai_islands.webp',
      '/media/places/rangamati_floating_market_poster.webp',
    ],
    providerName: 'Kaptai Lake Cruisers',
    startTimes: ['09:30', '14:00'],
    attributes: {
      highlights: ['Local bilingual guide', 'Handloom craft stop', 'Shuvolong gorge trail'],
      included: ['Local guide', 'Village trail coordination', 'Drinking water'],
      safetyNote: 'Ask permission before photographing residents or craft workshops.',
    },
  },
  {
    slug: 'kaptai-kayak-paddle',
    publicId: 'lst_kaptai_kayak',
    destinationSlug: 'rangamati',
    spotSlug: 'kaptai-lake',
    type: 'ACTIVITY',
    bookingMode: 'TIME_SLOT',
    title: 'Kaptai Lake Sunset Kayak Paddle',
    titleBn: 'কাপ্তাই হ্রদ সানসেট কায়াকিং',
    summary: 'Guided calm-water kayak loop between emerald hill islands on Kaptai Lake.',
    description:
      'Glide across mirror-still bays of Kaptai Lake in stable single or tandem kayaks with a lakeside instructor and safety boat nearby.',
    priceMinor: 70000,
    priceUnit: 'PER_PERSON',
    durationMinutes: 60,
    capacity: 8,
    maxQty: 6,
    ratingAvg: 4.9,
    ratingCount: 94,
    images: [
      '/media/places/rangamati_kaptai_lake.webp',
      '/media/places/rangamati_fishing_net.webp',
    ],
    providerName: 'Kaptai Lake Cruisers',
    startTimes: ['08:30', '11:00', '15:30'],
    attributes: {
      highlights: ['Mirror-calm lake coves', 'Tandem & solo kayaks', 'Safety escort'],
      included: ['Kayak & paddle', 'Life vest', 'Instructor briefing'],
      safetyNote: 'Life jackets must stay buckled for the full lake session.',
    },
  },
];

export async function seedOfferings(prisma: PrismaClient): Promise<void> {
  const destinations = await prisma.destination.findMany({
    include: { spots: true },
  });
  const destBySlug = new Map(destinations.map((d) => [d.slug, d]));

  const dhakaNow = new Date(Date.now() + 6 * 3_600_000);
  const today = new Date(
    Date.UTC(dhakaNow.getUTCFullYear(), dhakaNow.getUTCMonth(), dhakaNow.getUTCDate()),
  );
  const validTo = new Date(today.getTime() + 30 * 86_400_000);

  for (const item of SEED_ACTIVITIES) {
    const dest = destBySlug.get(item.destinationSlug);
    if (!dest) continue;

    const spot =
      dest.spots.find(
        (s) =>
          s.slug === item.spotSlug ||
          s.slug.includes(item.spotSlug) ||
          item.spotSlug.includes(s.slug),
      ) ?? null;

    let provider = await prisma.provider.findFirst({
      where: { name: item.providerName, destinationId: dest.id },
    });
    if (!provider) {
      const slugHash = item.providerName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 12)
        .toUpperCase();
      provider = await prisma.provider.create({
        data: {
          publicId: `PRV-${slugHash}-${dest.slug.slice(0, 3).toUpperCase()}`,
          name: item.providerName,
          destinationId: dest.id,
          status: 'APPROVED',
        },
      });
    }
    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId: provider.id, listingType: item.type } },
      update: { status: 'APPROVED' },
      create: { providerId: provider.id, listingType: item.type, status: 'APPROVED' },
    });

    const listing = await prisma.listing.upsert({
      where: { slug: item.slug },
      update: {
        title: item.title,
        titleBn: item.titleBn,
        summary: item.summary,
        description: item.description,
        fromPriceMinor: item.priceMinor,
        ratingAvg: item.ratingAvg,
        ratingCount: item.ratingCount,
        attributes: item.attributes as never,
      },
      create: {
        publicId: item.publicId,
        slug: item.slug,
        providerId: provider.id,
        destinationId: dest.id,
        spotId: spot?.id ?? null,
        type: item.type,
        bookingMode: item.bookingMode,
        status: 'ACTIVE',
        title: item.title,
        titleBn: item.titleBn,
        summary: item.summary,
        description: item.description,
        latitude: spot?.latitude ?? dest.latitude,
        longitude: spot?.longitude ?? dest.longitude,
        attributes: item.attributes as never,
        cancellationPolicy: {
          freeUntilHours: 6,
          lateRefundPercent: 50,
          noShowRefundPercent: 0,
        },
        fromPriceMinor: item.priceMinor,
        currency: 'BDT',
        ratingAvg: item.ratingAvg,
        ratingCount: item.ratingCount,
        publishedAt: new Date(),
      },
    });

    const mediaCount = await prisma.listingMedia.count({ where: { listingId: listing.id } });
    if (mediaCount === 0) {
      await prisma.listingMedia.createMany({
        data: item.images.map((url, idx) => ({
          listingId: listing.id,
          url,
          sortOrder: idx,
          alt: `${item.title} photo ${idx + 1}`,
        })),
      });
    }

    let offering = await prisma.offering.findFirst({
      where: { listingId: listing.id },
    });
    if (!offering) {
      offering = await prisma.offering.create({
        data: {
          listingId: listing.id,
          name: 'Standard',
          nameBn: item.titleBn,
          description: item.summary,
          priceMinor: item.priceMinor,
          currency: 'BDT',
          priceUnit: item.priceUnit,
          durationMinutes: item.durationMinutes,
          capacity: item.capacity,
          minQty: 1,
          maxQty: item.maxQty,
          isActive: true,
        },
      });

      await prisma.offeringSchedule.create({
        data: {
          offeringId: offering.id,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          startTimes: item.startTimes,
          validFrom: today,
          validTo,
          isActive: true,
        },
      });
    }

    // Generate 14 days of forward slots (UTC offset +06:00 Asia/Dhaka)
    for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
      const baseDay = new Date(today.getTime() + dayOffset * 86_400_000);
      const yyyy = baseDay.getUTCFullYear();
      const mm = String(baseDay.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(baseDay.getUTCDate()).padStart(2, '0');

      for (const hhmm of item.startTimes) {
        const startsAt = new Date(`${yyyy}-${mm}-${dd}T${hhmm}:00+06:00`);
        const endsAt = new Date(startsAt.getTime() + item.durationMinutes * 60_000);

        await prisma.offeringSlot.upsert({
          where: {
            offeringId_startsAt: {
              offeringId: offering.id,
              startsAt,
            },
          },
          update: {},
          create: {
            offeringId: offering.id,
            startsAt,
            endsAt,
            capacity: item.capacity,
            booked: 0,
            isBlocked: false,
          },
        });
      }
    }
  }

  // Seed nearby FACILITY listings (ATM, Pharmacy, Hospital, Washroom, Prayer Room) across destinations
  const facilitySeeds = [
    {
      slug: 'facility-kolatoli-atm',
      destinationSlug: 'coxs-bazar',
      spotSlug: 'kolatoli',
      title: 'Kolatoli Beachfront ATM Booth',
      titleBn: 'কলাতলী বিচ এটিএম বুথ',
      category: 'ATM',
      summary: '24/7 multi-bank ATM booth near Kolatoli circle.',
      latitude: 21.4148,
      longitude: 91.9848,
    },
    {
      slug: 'facility-laboni-washroom',
      destinationSlug: 'coxs-bazar',
      spotSlug: 'laboni',
      title: 'Laboni Point Tourist Washroom & Shower',
      titleBn: 'লাবণী পয়েন্ট ট্যুরিস্ট ওয়াশরুম',
      category: 'WASHROOM',
      summary: 'Clean changing rooms, lockers, and freshwater showers.',
      latitude: 21.4302,
      longitude: 91.9708,
    },
    {
      slug: 'facility-sugandha-pharmacy',
      destinationSlug: 'coxs-bazar',
      spotSlug: 'sugandha',
      title: 'Sugandha Seafront Pharmacy',
      titleBn: 'সুগন্ধা সি-ফ্রন্ট ফার্মেসি',
      category: 'PHARMACY',
      summary: 'First-aid supplies, sunscreen, and over-the-counter medicines.',
      latitude: 21.4222,
      longitude: 91.9781,
    },
    {
      slug: 'facility-ratargul-prayer',
      destinationSlug: 'sylhet',
      spotSlug: 'ratargul',
      title: 'Ratargul Ghat Prayer Room & Washroom',
      titleBn: 'রাতারগুল ঘাট নামাজ ঘর ও ওয়াশরুম',
      category: 'PRAYER_ROOM',
      summary: 'Covered prayer space and visitor washroom beside the boat ghat.',
      latitude: 25.0099,
      longitude: 91.9308,
    },
    {
      slug: 'facility-kaptai-hospital',
      destinationSlug: 'rangamati',
      spotSlug: 'kaptai-lake',
      title: 'Rangamati Sadar Hospital Clinic',
      titleBn: 'রাঙামাটি সদর হাসপাতাল ক্লিনিক',
      category: 'HOSPITAL',
      summary: '24-hour emergency clinic near the Kaptai Lake boat terminal.',
      latitude: 22.6415,
      longitude: 92.1922,
    },
    {
      slug: 'facility-bandarban-atm',
      destinationSlug: 'bandarban',
      spotSlug: 'nilgiri',
      title: 'Bandarban Town ATM & First Aid Point',
      titleBn: 'বান্দরবান এটিএম ও ফার্স্ট এইড পয়েন্ট',
      category: 'ATM',
      summary: 'Cash withdrawal and travel pharmacy before heading up to Nilgiri.',
      latitude: 22.1945,
      longitude: 92.2191,
    },
    {
      slug: 'facility-karamjal-washroom',
      destinationSlug: 'sundarbans',
      spotSlug: 'karamjal',
      title: 'Karamjal Jetty Visitor Washroom',
      titleBn: 'করমজল জেটি ভিজিটর ওয়াশরুম',
      category: 'WASHROOM',
      summary: 'Maintained jetty washroom and shaded waiting pavilion.',
      latitude: 22.4281,
      longitude: 89.5895,
    },
  ];

  for (const fac of facilitySeeds) {
    const dest = await prisma.destination.findUnique({
      where: { slug: fac.destinationSlug },
      include: { spots: true },
    });
    if (!dest) continue;
    const spot = dest.spots.find((s) => s.slug === fac.spotSlug) ?? null;

    let provider = await prisma.provider.findFirst({
      where: { destinationId: dest.id, name: `${dest.name} Visitor Services` },
    });
    if (!provider) {
      provider = await prisma.provider.create({
        data: {
          publicId: `PRV-FAC-${dest.slug.slice(0, 4).toUpperCase()}`,
          name: `${dest.name} Visitor Services`,
          destinationId: dest.id,
          status: 'APPROVED',
        },
      });
    }
    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId: provider.id, listingType: 'FACILITY' } },
      update: { status: 'APPROVED' },
      create: { providerId: provider.id, listingType: 'FACILITY', status: 'APPROVED' },
    });

    await prisma.listing.upsert({
      where: { slug: fac.slug },
      update: {
        title: fac.title,
        titleBn: fac.titleBn,
        summary: fac.summary,
        description: fac.summary,
        latitude: fac.latitude,
        longitude: fac.longitude,
        status: 'ACTIVE',
        attributes: { facilityKind: fac.category },
      },
      create: {
        publicId: `LST-${fac.slug.slice(9, 17).toUpperCase()}`,
        slug: fac.slug,
        providerId: provider.id,
        destinationId: dest.id,
        spotId: spot?.id ?? null,
        type: 'FACILITY',
        bookingMode: 'INFO',
        status: 'ACTIVE',
        title: fac.title,
        titleBn: fac.titleBn,
        summary: fac.summary,
        description: fac.summary,
        latitude: fac.latitude,
        longitude: fac.longitude,
        fromPriceMinor: 0,
        currency: 'BDT',
        attributes: { facilityKind: fac.category },
        cancellationPolicy: { freeUntilHours: 0, lateRefundPercent: 0, noShowRefundPercent: 0 },
        publishedAt: new Date(),
      },
    });
  }
}

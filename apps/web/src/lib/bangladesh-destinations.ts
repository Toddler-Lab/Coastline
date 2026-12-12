import type { DestinationSummaryDto } from '@coastline/api-contracts';
import districtData from './bangladesh-districts.json';

export type DestinationCategory =
  'coast' | 'hills' | 'forest' | 'river' | 'heritage' | 'tea' | 'city';

export type DivisionId = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';

export interface CuratedDestination {
  slug: string;
  name: string;
  nameBn: string;
  divisionId: DivisionId;
  districtSlug: string;
  district: string;
  districtBn: string;
  latitude: number;
  longitude: number;
  category: DestinationCategory;
  tagline: string;
  taglineBn: string;
  highlights: string[];
  highlightsBn: string[];
  bestSeason: string;
  bestSeasonBn: string;
  photo?: string;
}

export interface MapDestination extends CuratedDestination {
  status: 'live' | 'coming-soon';
  x: number;
  y: number;
  live?: DestinationSummaryDto;
}

/** Expanded slightly beyond 0..428 x 0..604 so offshore spots (e.g. Saint Martin's) never clip. */
export const MAP_VIEWBOX = '-10 -10 448 632';

const SVG_BOUNDS = {
  minX: 0,
  maxX: 427.8,
  minY: 0.1,
  maxY: 604.3,
  pinMinX: 4,
  pinMaxX: 424,
  pinMinY: 4,
  pinMaxY: 614,
} as const;

const BD_GEO_BOUNDS = {
  minLng: 88.01,
  maxLng: 92.673,
  minLat: 20.743,
  maxLat: 26.634,
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Projects geographic WGS-84 coordinates onto the SVG coordinate space of
 * `bangladesh-districts.json`, clamping safely inside the expanded viewBox.
 */
export function projectBangladeshPoint(
  latitude: number,
  longitude: number,
): { x: number; y: number } {
  const xRatio = (longitude - BD_GEO_BOUNDS.minLng) / (BD_GEO_BOUNDS.maxLng - BD_GEO_BOUNDS.minLng);
  const yRatio = (latitude - BD_GEO_BOUNDS.minLat) / (BD_GEO_BOUNDS.maxLat - BD_GEO_BOUNDS.minLat);

  const rawX = SVG_BOUNDS.minX + xRatio * (SVG_BOUNDS.maxX - SVG_BOUNDS.minX);
  const rawY = SVG_BOUNDS.maxY - yRatio * (SVG_BOUNDS.maxY - SVG_BOUNDS.minY);

  return {
    x: Number(clamp(rawX, SVG_BOUNDS.pinMinX, SVG_BOUNDS.pinMaxX).toFixed(1)),
    y: Number(clamp(rawY, SVG_BOUNDS.pinMinY, SVG_BOUNDS.pinMaxY).toFixed(1)),
  };
}

/**
 * Deterministic iterative push-apart so nearby pins (e.g. in the Chattogram Hill Tracts)
 * never stack invisibly on top of each other.
 */
export function resolvePinCollisions<T extends { x: number; y: number }>(
  points: T[],
  minDist = 18,
): T[] {
  const out = points.map((p) => ({ ...p }));
  const iterations = 8;

  for (let iter = 0; iter < iterations; iter += 1) {
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) {
        const a = out[i]!;
        const b = out[j]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);

        if (dist >= minDist) continue;
        if (dist < 0.001) {
          dx = 1;
          dy = 0.3;
          dist = Math.hypot(dx, dy);
        }

        const push = (minDist - dist) / 2 + 0.15;
        const ux = dx / dist;
        const uy = dy / dist;

        a.x = clamp(a.x - ux * push, SVG_BOUNDS.pinMinX, SVG_BOUNDS.pinMaxX);
        a.y = clamp(a.y - uy * push, SVG_BOUNDS.pinMinY, SVG_BOUNDS.pinMaxY);
        b.x = clamp(b.x + ux * push, SVG_BOUNDS.pinMinX, SVG_BOUNDS.pinMaxX);
        b.y = clamp(b.y + uy * push, SVG_BOUNDS.pinMinY, SVG_BOUNDS.pinMaxY);
      }
    }
  }

  return out.map((p) => ({
    ...p,
    x: Number(p.x.toFixed(1)),
    y: Number(p.y.toFixed(1)),
  }));
}

/**
 * Independent curated catalog of 22 iconic Bangladesh tourist destinations across all 8 divisions.
 * Works offline and without admin seeding; matching slugs automatically upgrade to Live when
 * present in the backend `DestinationSummaryDto[]`.
 */
export const BANGLADESH_TOURIST_DESTINATIONS: readonly CuratedDestination[] = [
  // Division 2: Chattogram
  {
    slug: 'coxs-bazar',
    name: "Cox's Bazar",
    nameBn: 'কক্সবাজার',
    divisionId: '2',
    districtSlug: 'coxs-bazar',
    district: "Cox's Bazar",
    districtBn: 'কক্সবাজার',
    latitude: 21.427,
    longitude: 92.006,
    category: 'coast',
    tagline: 'World’s longest natural sea beach, Marine Drive cliffs, and golden sunsets.',
    taglineBn: 'বিশ্বের দীর্ঘতম প্রাকৃতিক সমুদ্রসৈকত, মেরিন ড্রাইভ ও সোনালি সূর্যাস্ত।',
    highlights: ['Laboni & Kolatoli', 'Inani Coral Beach', 'Marine Drive'],
    highlightsBn: ['লাবণী ও কলাতলী', 'ইনানী প্রবাল সৈকত', 'মেরিন ড্রাইভ'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
    photo: '/media/places/coxs_bazar_poster.webp',
  },
  {
    slug: 'saint-martins',
    name: "Saint Martin's Island",
    nameBn: 'সেন্টমার্টিন দ্বীপ',
    divisionId: '2',
    districtSlug: 'coxs-bazar',
    district: "Cox's Bazar",
    districtBn: 'কক্সবাজার',
    latitude: 20.627,
    longitude: 92.323,
    category: 'coast',
    tagline: 'Bangladesh’s only coral island with turquoise water and coconut palms.',
    taglineBn: 'নীল জলরাশি ও নারিকেল বাগান ঘেরা বাংলাদেশের একমাত্র প্রবাল দ্বীপ।',
    highlights: ['Chhera Dwip', 'Coral Reefs', 'Stargazing'],
    highlightsBn: ['ছেঁড়া দ্বীপ', 'প্রবাল প্রাচীর', 'রাতের তারা দেখা'],
    bestSeason: 'Nov – Feb',
    bestSeasonBn: 'নভেম্বর – ফেব্রুয়ারি',
    photo: '/media/places/coxs_saintmartin.webp',
  },
  {
    slug: 'rangamati',
    name: 'Rangamati',
    nameBn: 'রাঙামাটি',
    divisionId: '2',
    districtSlug: 'rangamati',
    district: 'Rangamati',
    districtBn: 'রাঙামাটি',
    latitude: 22.653,
    longitude: 92.179,
    category: 'river',
    tagline: 'Emerald Kaptai Lake islands, hanging bridges, and indigenous hill culture.',
    taglineBn: 'সবুজাভ কাপ্তাই হ্রদের দ্বীপ, ঝুলন্ত সেতু ও পাহাড়ি সংস্কৃতি।',
    highlights: ['Kaptai Lake', 'Hanging Bridge', 'Shuvolong Waterfall'],
    highlightsBn: ['কাপ্তাই হ্রদ', 'ঝুলন্ত সেতু', 'শুভলং ঝর্ণা'],
    bestSeason: 'Sep – Mar',
    bestSeasonBn: 'সেপ্টেম্বর – মার্চ',
    photo: '/media/places/rangamati_lake_poster.webp',
  },
  {
    slug: 'bandarban',
    name: 'Bandarban',
    nameBn: 'বান্দরবান',
    divisionId: '2',
    districtSlug: 'bandarban',
    district: 'Bandarban',
    districtBn: 'বান্দরবান',
    latitude: 22.195,
    longitude: 92.218,
    category: 'hills',
    tagline: 'Misty cloud-kissed ridges, Boga Lake, and the highest peaks of Bangladesh.',
    taglineBn: 'মেঘছোঁয়া পাহাড়চূড়া, বগা লেক ও বাংলাদেশের সর্বোচ্চ শৃঙ্গসমূহ।',
    highlights: ['Nilgiri Hills', 'Boga Lake', 'Nafakhum'],
    highlightsBn: ['নীলগিরি পাহাড়', 'বগা লেক', 'নাফাখুম'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
    photo: '/media/places/bandarban_poster.webp',
  },
  {
    slug: 'sajek-valley',
    name: 'Sajek Valley',
    nameBn: 'সাজেক ভ্যালি',
    divisionId: '2',
    districtSlug: 'rangamati',
    district: 'Rangamati',
    districtBn: 'রাঙামাটি',
    latitude: 23.381,
    longitude: 92.294,
    category: 'hills',
    tagline: 'Sea of clouds above the Mizoram border ridges at sunrise and dusk.',
    taglineBn: 'ভোর ও গোধূলিতে মেঘের সমুদ্রের ওপর পাহাড়ি উপত্যকা।',
    highlights: ['Konglak Para', 'Helipad Sunrise', 'Cloud Sea'],
    highlightsBn: ['কংলাক পাড়া', 'হেলিপ্যাড সূর্যোদয়', 'মেঘের ভেলা'],
    bestSeason: 'Year-round',
    bestSeasonBn: 'সারা বছর',
    photo: '/media/places/rangamati_sajek.webp',
  },
  {
    slug: 'khagrachhari',
    name: 'Khagrachhari',
    nameBn: 'খাগড়াছড়ি',
    divisionId: '2',
    districtSlug: 'khagrachari',
    district: 'Khagrachhari',
    districtBn: 'খাগড়াছড়ি',
    latitude: 23.119,
    longitude: 91.984,
    category: 'hills',
    tagline: 'Mysterious Alutila cave, Risang waterfall, and terraced hill roads.',
    taglineBn: 'রহস্যময় আলুটিলা গুহা, রিছাং ঝর্ণা ও পাহাড়ি আঁকাবাঁকা পথ।',
    highlights: ['Alutila Cave', 'Risang Waterfall', 'Tareng'],
    highlightsBn: ['আলুটিলা গুহা', 'রিছাং ঝর্ণা', 'তারেং'],
    bestSeason: 'Aug – Feb',
    bestSeasonBn: 'আগস্ট – ফেব্রুয়ারি',
  },
  {
    slug: 'patenga',
    name: 'Patenga & Chattogram',
    nameBn: 'পতেঙ্গা ও চট্টগ্রাম',
    divisionId: '2',
    districtSlug: 'chattogram',
    district: 'Chattogram',
    districtBn: 'চট্টগ্রাম',
    latitude: 22.238,
    longitude: 91.787,
    category: 'coast',
    tagline: 'Karnaphuli estuary sunsets, Foy’s Lake hills, and port-city heritage.',
    taglineBn: 'কর্ণফুলী মোহনার সূর্যাস্ত, ফয়েজ লেক ও বন্দরনগরীর ঐতিহ্য।',
    highlights: ['Patenga Beach', 'Foy’s Lake', 'Bhatiyari'],
    highlightsBn: ['পতেঙ্গা সৈকত', 'ফয়েজ লেক', 'ভাটিয়ারী'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
  },
  {
    slug: 'nijhum-dwip',
    name: 'Nijhum Dwip',
    nameBn: 'নিঝুম দ্বীপ',
    divisionId: '2',
    districtSlug: 'noakhali',
    district: 'Noakhali',
    districtBn: 'নোয়াখালী',
    latitude: 22.058,
    longitude: 91.005,
    category: 'forest',
    tagline: 'Quiet mangrove estuary island famous for spotted deer and migratory birds.',
    taglineBn: 'চিত্রা হরিণ ও অতিথি পাখির শান্ত ম্যানগ্রোভ দ্বীপ।',
    highlights: ['Spotted Deer', 'Keora Forest', 'Namaj Bazar'],
    highlightsBn: ['চিত্রা হরিণ', 'কেওড়া বন', 'নামার বাজার'],
    bestSeason: 'Nov – Mar',
    bestSeasonBn: 'নভেম্বর – মার্চ',
  },

  // Division 7: Sylhet
  {
    slug: 'sylhet',
    name: 'Sylhet',
    nameBn: 'সিলেট',
    divisionId: '7',
    districtSlug: 'sylhet',
    district: 'Sylhet',
    districtBn: 'সিলেট',
    latitude: 24.895,
    longitude: 91.869,
    category: 'tea',
    tagline: 'Rolling green tea estates, Ratargul swamp forest, and clear hill rivers.',
    taglineBn: 'সবুজ চা-বাগান, রাতারগুল জলারবন ও স্বচ্ছ পাহাড়ি নদী।',
    highlights: ['Ratargul Swamp', 'Lalakkhal', 'Malnichhara Tea'],
    highlightsBn: ['রাতারগুল', 'লালাখাল', 'মালনীছড়া চা-বাগান'],
    bestSeason: 'Jul – Mar',
    bestSeasonBn: 'জুলাই – মার্চ',
    photo: '/media/places/sylhet_poster.webp',
  },
  {
    slug: 'sreemangal',
    name: 'Sreemangal',
    nameBn: 'শ্রীমঙ্গল',
    divisionId: '7',
    districtSlug: 'maulvibazar',
    district: 'Moulvibazar',
    districtBn: 'মৌলভীবাজার',
    latitude: 24.306,
    longitude: 91.729,
    category: 'tea',
    tagline: 'Tea capital of Bangladesh, Lawachara rainforest, and Baikka Beel wetlands.',
    taglineBn: 'বাংলাদেশের চায়ের রাজধানী, লাউয়াছড়া বন ও বাইক্কা বিল।',
    highlights: ['Lawachara Forest', 'Madhabpur Lake', 'Baikka Beel'],
    highlightsBn: ['লাউয়াছড়া', 'মাধবপুর লেক', 'বাইক্কা বিল'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
    photo: '/media/places/sylhet_tea.webp',
  },
  {
    slug: 'tanguar-haor',
    name: 'Tanguar Haor',
    nameBn: 'টাঙ্গুয়ার হাওর',
    divisionId: '7',
    districtSlug: 'sunamganj',
    district: 'Sunamganj',
    districtBn: 'সুনামগঞ্জ',
    latitude: 25.145,
    longitude: 91.073,
    category: 'river',
    tagline: 'Vast freshwater wetland beneath the Meghalaya hills with houseboat stays.',
    taglineBn: 'মেঘালয় পাহাড়ের পাদদেশে বিস্তীর্ণ হাওর ও হাউসবোট ভ্রমণ।',
    highlights: ['Watchtower', 'Niladri Lake', 'Houseboats'],
    highlightsBn: ['ওয়াচ টাওয়ার', 'নীলাদ্রি লেক', 'হাউসবোট'],
    bestSeason: 'Jun – Oct',
    bestSeasonBn: 'জুন – অক্টোবর',
    photo: '/media/places/bd_wooden_boats.webp',
  },
  {
    slug: 'jaflong',
    name: 'Jaflong & Bichanakandi',
    nameBn: 'জাফলং ও বিছানাকান্দি',
    divisionId: '7',
    districtSlug: 'sylhet',
    district: 'Sylhet',
    districtBn: 'সিলেট',
    latitude: 25.163,
    longitude: 92.017,
    category: 'river',
    tagline: 'Crystal pebble beds where Meghalaya waterfalls meet the Piyain river.',
    taglineBn: 'মেঘালয়ের ঝর্ণা ও পিয়াইন নদীর স্বচ্ছ পাথরের বিছানা।',
    highlights: ['Zero Point', 'Piyain River', 'Bichanakandi'],
    highlightsBn: ['জিরো পয়েন্ট', 'পিয়াইন নদী', 'বিছানাকান্দি'],
    bestSeason: 'Jun – Feb',
    bestSeasonBn: 'জুন – ফেব্রুয়ারি',
    photo: '/media/places/sylhet_jaflong.webp',
  },

  // Division 4: Khulna
  {
    slug: 'sundarbans',
    name: 'Sundarbans',
    nameBn: 'সুন্দরবন',
    divisionId: '4',
    districtSlug: 'khulna',
    district: 'Khulna & Bagerhat',
    districtBn: 'খুলনা ও বাগেরহাট',
    latitude: 22.05,
    longitude: 89.55,
    category: 'forest',
    tagline: 'World’s largest tidal mangrove forest, quiet creeks, and Bengal tiger habitat.',
    taglineBn: 'বিশ্বের বৃহত্তম ম্যানগ্রোভ বন, শান্ত খাঁড়ি ও রয়েল বেঙ্গল টাইগারের আবাস।',
    highlights: ['Karamjal', 'Kotka Beach', 'Hiron Point'],
    highlightsBn: ['করমজল', 'কটকা', 'হিরণ পয়েন্ট'],
    bestSeason: 'Nov – Mar',
    bestSeasonBn: 'নভেম্বর – মার্চ',
    photo: '/media/places/sundarbans_poster.webp',
  },
  {
    slug: 'bagerhat',
    name: 'Bagerhat Heritage',
    nameBn: 'বাগেরহাট ঐতিহ্য',
    divisionId: '4',
    districtSlug: 'bagerhat',
    district: 'Bagerhat',
    districtBn: 'বাগেরহাট',
    latitude: 22.674,
    longitude: 89.741,
    category: 'heritage',
    tagline: 'UNESCO-listed 15th-century Sixty Dome Mosque and historic Khalifatabad.',
    taglineBn: 'ইউনেস্কো স্বীকৃত ঐতিহাসিক ষাটগম্বুজ মসজিদ ও খলিফাতাবাদ নগরী।',
    highlights: ['Sixty Dome Mosque', 'Khan Jahan Shrine', 'Nine Dome Mosque'],
    highlightsBn: ['ষাটগম্বুজ মসজিদ', 'খান জাহান মাজার', 'নয়গম্বুজ মসজিদ'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
  },

  // Division 1: Barishal
  {
    slug: 'kuakata',
    name: 'Kuakata',
    nameBn: 'কুয়াকাটা',
    divisionId: '1',
    districtSlug: 'patuakhali',
    district: 'Patuakhali',
    districtBn: 'পটুয়াখালী',
    latitude: 21.821,
    longitude: 90.121,
    category: 'coast',
    tagline: 'Sagar Kanya — rare panoramic beach for both sunrise and sunset over the Bay.',
    taglineBn: 'সাগরকন্যা — একই সৈকত থেকে সূর্যোদয় ও সূর্যাস্ত দেখার অনন্য স্থান।',
    highlights: ['Sunrise & Sunset', 'Fatrar Char', 'Rakhaine Village'],
    highlightsBn: ['সূর্যোদয় ও সূর্যাস্ত', 'ফাতরার চর', 'রাখাইন পল্লী'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
  },
  {
    slug: 'barishal-floating-market',
    name: 'Barishal Floating Market',
    nameBn: 'বরিশালের ভাসমান বাজার',
    divisionId: '1',
    districtSlug: 'jhalokati',
    district: 'Pirojpur & Jhalokati',
    districtBn: 'পিরোজপুর ও ঝালকাঠি',
    latitude: 22.742,
    longitude: 90.109,
    category: 'river',
    tagline: 'Century-old canal boat markets of Vimruli and Atghar Kuriana guava orchards.',
    taglineBn: 'ভীমরুলি ও আটঘর কুড়িয়ানার শতবর্ষী খালের ভাসমান পেয়ারা বাজার।',
    highlights: ['Vimruli Canal', 'Atghar Kuriana', 'Backwater Boats'],
    highlightsBn: ['ভীমরুলি খাল', 'আটঘর কুড়িয়ানা', 'নৌকা ভ্রমণ'],
    bestSeason: 'Jul – Sep',
    bestSeasonBn: 'জুলাই – সেপ্টেম্বর',
    photo: '/media/places/bd_river_delta.webp',
  },

  // Division 3: Dhaka
  {
    slug: 'old-dhaka',
    name: 'Old Dhaka & Lalbagh',
    nameBn: 'পুরান ঢাকা ও লালবাগ',
    divisionId: '3',
    districtSlug: 'dhaka',
    district: 'Dhaka',
    districtBn: 'ঢাকা',
    latitude: 23.719,
    longitude: 90.388,
    category: 'city',
    tagline: 'Mughal forts, riverfront Ahsan Manzil, and timeless culinary alleys.',
    taglineBn: 'মোঘল দুর্গ, বুড়িগঙ্গার তীরে আহসান মঞ্জিল ও ঐতিহ্যবাহী খাবার।',
    highlights: ['Lalbagh Fort', 'Ahsan Manzil', 'Sadarghat'],
    highlightsBn: ['লালবাগ কেল্লা', 'আহসান মঞ্জিল', 'সদরঘাট'],
    bestSeason: 'Nov – Feb',
    bestSeasonBn: 'নভেম্বর – ফেব্রুয়ারি',
  },
  {
    slug: 'sonargaon',
    name: 'Sonargaon & Panam City',
    nameBn: 'সোনারগাঁও ও পানাম নগর',
    divisionId: '3',
    districtSlug: 'narayanganj',
    district: 'Narayanganj',
    districtBn: 'নারায়ণগঞ্জ',
    latitude: 23.646,
    longitude: 90.598,
    category: 'heritage',
    tagline: 'Preserved merchant street of Panam Nagar and the Folk Arts Museum.',
    taglineBn: 'বাংলার প্রাচীন রাজধানী, পানাম নগর ও লোকশিল্প জাদুঘর।',
    highlights: ['Panam Nagar', 'Folk Art Museum', 'Goaldi Mosque'],
    highlightsBn: ['পানাম নগর', 'লোকশিল্প জাদুঘর', 'গোয়ালদী মসজিদ'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
  },

  // Division 5: Rajshahi
  {
    slug: 'paharpur',
    name: 'Paharpur Mahavihara',
    nameBn: 'পাহাড়পুর বৌদ্ধ বিহার',
    divisionId: '5',
    districtSlug: 'naogaon',
    district: 'Naogaon',
    districtBn: 'নওগাঁ',
    latitude: 25.031,
    longitude: 88.977,
    category: 'heritage',
    tagline: '8th-century Pala dynasty terracotta monastery and UNESCO World Heritage site.',
    taglineBn: 'অষ্টম শতাব্দীর পাল আমলের পোড়ামাটির ঐতিহাসিক বৌদ্ধ বিহার।',
    highlights: ['Somapura Vihara', 'Terracotta Plaques', 'Site Museum'],
    highlightsBn: ['সোমপুর বিহার', 'পোড়ামাটির ফলক', 'জাদুঘর'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
  },
  {
    slug: 'mahasthangarh',
    name: 'Mahasthangarh',
    nameBn: 'মহাস্থানগড়',
    divisionId: '5',
    districtSlug: 'bogura',
    district: 'Bogura',
    districtBn: 'বগুড়া',
    latitude: 24.961,
    longitude: 89.343,
    category: 'heritage',
    tagline: 'Oldest archaeological citadel of Bengal dating back to the 3rd century BCE.',
    taglineBn: 'খ্রিস্টপূর্ব তৃতীয় শতাব্দীর বাংলার প্রাচীনতম প্রত্নতাত্ত্বিক নগরী।',
    highlights: ['Citadel Ramparts', 'Govinda Bhita', 'Behula’s Basor Ghar'],
    highlightsBn: ['দুর্গ প্রাচীর', 'গোবিন্দ ভিটা', 'বেহুলার বাসরঘর'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
  },
  {
    slug: 'rajshahi-puthia',
    name: 'Rajshahi & Puthia',
    nameBn: 'রাজশাহী ও পুঠিয়া',
    divisionId: '5',
    districtSlug: 'rajshahi',
    district: 'Rajshahi',
    districtBn: 'রাজশাহী',
    latitude: 24.367,
    longitude: 88.838,
    category: 'heritage',
    tagline: 'Padma riverbanks, mango orchards, and terracotta temples of Puthia.',
    taglineBn: 'পদ্মা পাড়, আমের বাগান ও পুঠিয়ার টেরাকোটা মন্দির।',
    highlights: ['Puthia Rajbari', 'Varendra Museum', 'Padma Promenade'],
    highlightsBn: ['পুঠিয়া রাজবাড়ী', 'বরেন্দ্র জাদুঘর', 'পদ্মা পাড়'],
    bestSeason: 'Nov – Jun',
    bestSeasonBn: 'নভেম্বর – জুন',
  },

  // Division 6: Rangpur
  {
    slug: 'panchagarh-tetulia',
    name: 'Panchagarh & Tetulia',
    nameBn: 'পঞ্চগড় ও তেঁতুলিয়া',
    divisionId: '6',
    districtSlug: 'panchagarh',
    district: 'Panchagarh',
    districtBn: 'পঞ্চগড়',
    latitude: 26.494,
    longitude: 88.347,
    category: 'hills',
    tagline: 'Northernmost plain tea gardens with clear-morning views of Kangchenjunga.',
    taglineBn: 'উত্তরের সমতল চা-বাগান ও শরতে কাঞ্চনজঙ্ঘার স্পষ্ট দৃশ্য।',
    highlights: ['Kangchenjunga View', 'Banglabandha', 'Plain Tea Gardens'],
    highlightsBn: ['কাঞ্চনজঙ্ঘা দর্শন', 'বাংলাবান্ধা', 'সমতল চা-বাগান'],
    bestSeason: 'Oct – Dec',
    bestSeasonBn: 'অক্টোবর – ডিসেম্বর',
  },
  {
    slug: 'tajhat-rangpur',
    name: 'Tajhat Palace',
    nameBn: 'তাজহাট জমিদার বাড়ি',
    divisionId: '6',
    districtSlug: 'rangpur',
    district: 'Rangpur',
    districtBn: 'রংপুর',
    latitude: 25.722,
    longitude: 89.281,
    category: 'heritage',
    tagline: 'Grand early-20th-century marble-staircase palace and regional museum.',
    taglineBn: 'মার্বেল সিঁড়ির বিশাল প্রাসাদ ও উত্তরবঙ্গের ঐতিহাসিক জাদুঘর।',
    highlights: ['Tajhat Palace', 'Vinnya Jagat', 'Teesta Barrage'],
    highlightsBn: ['তাজহাট প্রাসাদ', 'ভিন্নজগৎ', 'তিস্তা ব্যারেজ'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
  },

  // Division 8: Mymensingh
  {
    slug: 'birishiri',
    name: 'Birishiri & Durgapur',
    nameBn: 'বিরিশিরি ও দুর্গাপুর',
    divisionId: '8',
    districtSlug: 'netrokona',
    district: 'Netrokona',
    districtBn: 'নেত্রকোনা',
    latitude: 25.125,
    longitude: 90.669,
    category: 'hills',
    tagline: 'Turquoise China-clay lakes of Bijoypur and the sandy Someshwari river.',
    taglineBn: 'বিজয়পুরের নীলচে চীনামাটির পাহাড় ও সোমেশ্বরী নদী।',
    highlights: ['Ceramic Hills', 'Someshwari River', 'Ranikhong'],
    highlightsBn: ['চীনামাটির পাহাড়', 'সোমেশ্বরী নদী', 'রাণীখং'],
    bestSeason: 'Oct – Mar',
    bestSeasonBn: 'অক্টোবর – মার্চ',
  },
];

function inferDistrict({ x, y }: { x: number; y: number }) {
  return districtData.districts.reduce((nearest, district) =>
    Math.hypot(district.cx - x, district.cy - y) < Math.hypot(nearest.cx - x, nearest.cy - y)
      ? district
      : nearest,
  );
}

/**
 * Merges live backend destinations into the curated Bangladesh map catalog.
 * - Matching slugs upgrade to `status: 'live'` with real `spotCount`, `services`, and `topAlert`.
 * - Any brand-new admin-created destination not in the static catalog is plotted automatically.
 */
export function mergeMapDestinations(liveDestinations: DestinationSummaryDto[]): MapDestination[] {
  const liveBySlug = new Map(liveDestinations.map((d) => [d.slug, d]));
  const seen = new Set<string>();

  const merged: Array<Omit<MapDestination, 'x' | 'y'> & { x: number; y: number }> = [];

  for (const item of BANGLADESH_TOURIST_DESTINATIONS) {
    const live = liveBySlug.get(item.slug);
    seen.add(item.slug);

    const lat = live && Number.isFinite(live.latitude) ? live.latitude : item.latitude;
    const lng = live && Number.isFinite(live.longitude) ? live.longitude : item.longitude;
    const coords = projectBangladeshPoint(lat, lng);

    merged.push({
      ...item,
      name: live?.name || item.name,
      nameBn: live?.nameBn || item.nameBn,
      tagline: live?.tagline || item.tagline,
      latitude: lat,
      longitude: lng,
      status: live ? 'live' : 'coming-soon',
      live,
      x: coords.x,
      y: coords.y,
    });
  }

  for (const live of liveDestinations) {
    if (seen.has(live.slug)) continue;
    const lat = Number.isFinite(live.latitude) ? live.latitude : 23.81;
    const lng = Number.isFinite(live.longitude) ? live.longitude : 90.41;
    const coords = projectBangladeshPoint(lat, lng);
    const district =
      districtData.districts.find((d) => d.slug === live.slug) ?? inferDistrict(coords);

    merged.push({
      slug: live.slug,
      name: live.name,
      nameBn: live.nameBn || live.name,
      divisionId: district.div as DivisionId,
      districtSlug: district.slug,
      district: district.name,
      districtBn: district.bn,
      latitude: lat,
      longitude: lng,
      category: 'coast',
      tagline: live.tagline,
      taglineBn: live.tagline,
      highlights: [`${live.spotCount} spots`],
      highlightsBn: [`${live.spotCount}টি স্পট`],
      bestSeason: 'Oct – Mar',
      bestSeasonBn: 'অক্টোবর – মার্চ',
      status: 'live',
      live,
      x: coords.x,
      y: coords.y,
    });
  }

  return resolvePinCollisions(merged, 18);
}

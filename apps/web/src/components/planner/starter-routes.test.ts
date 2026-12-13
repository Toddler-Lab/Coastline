import { describe, expect, it } from 'vitest';
import type { ListedPlannerPlaceDto } from '@coastline/api-contracts';
import {
  dedupeSearchResults,
  formatPlannerDistance,
  formatPlannerDuration,
  formatPlannerPrice,
  toRealMapPlace,
} from './planner-format';
import { buildStarterRoutes } from './starter-routes';

function makeCatalogSpot(
  destinationSlug: string,
  slug: string,
  name: string,
  nameBn: string,
  latitude: number,
  longitude: number,
): ListedPlannerPlaceDto {
  return {
    id: `spot:${destinationSlug}:${slug}`,
    name,
    nameBn,
    destinationSlug,
    destinationName: destinationSlug,
    category: 'TOURIST_SPOT',
    kind: 'GENERAL_PLACE',
    listingType: 'SPOT',
    subtitle: `Spot · ${destinationSlug}`,
    description: null,
    latitude,
    longitude,
    imageUrl: null,
    href: `/d/${destinationSlug}/s/${slug}`,
    bookHref: null,
    listingPublicId: null,
    fromPriceMinor: null,
    currency: null,
    ratingAvg: null,
    ratingCount: null,
  };
}

const COXS_PLACES: ListedPlannerPlaceDto[] = [
  makeCatalogSpot('coxs-bazar', 'laboni-beach', 'Laboni Beach', 'লাবণী সৈকত', 21.4285, 91.9705),
  makeCatalogSpot('coxs-bazar', 'himchari', 'Himchari', 'হিমছড়ি', 21.35, 92.028),
  makeCatalogSpot('coxs-bazar', 'inani-beach', 'Inani Beach', 'ইনানী সৈকত', 21.2135, 92.048),
  makeCatalogSpot('coxs-bazar', 'sugandha-beach', 'Sugandha Beach', 'সুগন্ধা সৈকত', 21.4212, 91.9775),
  makeCatalogSpot('coxs-bazar', 'patuartek', 'Patuartek Beach', 'পাটুয়ারটেক সৈকত', 21.1742, 92.0544),
];

const ALL_DESTINATION_PLACES: ListedPlannerPlaceDto[] = [
  ...COXS_PLACES,
  makeCatalogSpot('sylhet', 'ratargul', 'Ratargul Swamp Forest', 'রাতারগুল জলাবন', 25.0097, 91.9311),
  makeCatalogSpot('sylhet', 'jaflong', 'Jaflong', 'জাফলং', 25.1636, 92.0175),
  makeCatalogSpot('sylhet', 'sada-pathor', 'Sada Pathor (Bholaganj)', 'সাদা পাথর', 25.1744, 91.7511),
  makeCatalogSpot('sylhet', 'bichanakandi', 'Bichanakandi', 'বিছানাকান্দি', 25.1806, 91.8919),
  makeCatalogSpot('rangamati', 'hanging-bridge', 'Hanging Bridge', 'ঝুলন্ত সেতু', 22.6386, 92.1867),
  makeCatalogSpot('rangamati', 'kaptai-lake', 'Kaptai Lake', 'কাপ্তাই হ্রদ', 22.6, 92.21),
  makeCatalogSpot('rangamati', 'shuvolong', 'Shuvolong Waterfall', 'শুভলং ঝরনা', 22.6847, 92.2683),
  makeCatalogSpot('rangamati', 'sajek-valley', 'Sajek Valley', 'সাজেক ভ্যালি', 23.3819, 92.2938),
  makeCatalogSpot('bandarban', 'nilachal', 'Nilachal', 'নীলাচল', 22.1725, 92.2031),
  makeCatalogSpot('bandarban', 'chimbuk', 'Chimbuk Hill', 'চিম্বুক পাহাড়', 22.0289, 92.2636),
  makeCatalogSpot('bandarban', 'nilgiri', 'Nilgiri Hill', 'নীলগিরি পাহাড়', 21.9114, 92.3239),
  makeCatalogSpot('bandarban', 'boga-lake', 'Boga Lake', 'বগা লেক', 21.9817, 92.4694),
  makeCatalogSpot('bandarban', 'nafakhum', 'Nafakhum Waterfall', 'নাফাখুম ঝরনা', 21.7475, 92.5197),
  makeCatalogSpot('sundarbans', 'karamjal', 'Karamjal Wildlife Center', 'করমজল', 22.4283, 89.5892),
  makeCatalogSpot('sundarbans', 'harbaria', 'Harbaria Eco-Park', 'হাড়বাড়িয়া ইকোপার্ক', 22.2972, 89.6114),
  makeCatalogSpot('sundarbans', 'katka', 'Katka Sanctuary', 'কটকা অভয়ারণ্য', 21.8558, 89.7764),
  makeCatalogSpot('sundarbans', 'hiron-point', 'Hiron Point', 'হিরণ পয়েন্ট', 21.7789, 89.4619),
];

describe('starter-routes', () => {
  it.each(['coxs-bazar', 'sylhet', 'rangamati', 'bandarban', 'sundarbans'])(
    'buildStarterRoutes returns 1-2 curated routes for %s using catalog coordinates only',
    (slug) => {
      const routes = buildStarterRoutes(slug, ALL_DESTINATION_PLACES);
      expect(routes.length).toBeGreaterThanOrEqual(1);
      expect(routes.length).toBeLessThanOrEqual(2);

      for (const route of routes) {
        expect(route.destinationSlug).toBe(slug);
        expect(route.titleEn.trim().length).toBeGreaterThan(0);
        expect(route.titleBn.trim().length).toBeGreaterThan(0);
        expect(route.subtitleEn.trim().length).toBeGreaterThan(0);
        expect(route.subtitleBn.trim().length).toBeGreaterThan(0);

        const catalogOrigin = ALL_DESTINATION_PLACES.find((p) => p.id === route.origin.id);
        const catalogDest = ALL_DESTINATION_PLACES.find((p) => p.id === route.destination.id);
        expect(catalogOrigin).toBeDefined();
        expect(catalogDest).toBeDefined();
        expect(route.origin.latitude).toBe(catalogOrigin!.latitude);
        expect(route.origin.longitude).toBe(catalogOrigin!.longitude);
        expect(route.destination.latitude).toBe(catalogDest!.latitude);
        expect(route.destination.longitude).toBe(catalogDest!.longitude);
      }
    },
  );

  it('omits routes whose endpoints are absent from places and never invents coordinates', () => {
    // Only Laboni Beach present -> no destination endpoint exists for either Cox's Bazar route
    expect(buildStarterRoutes('coxs-bazar', [COXS_PLACES[0]!])).toEqual([]);
    expect(buildStarterRoutes('coxs-bazar', [])).toEqual([]);

    // Only Marine Drive endpoints (Laboni + Inani) -> returns only the Marine Drive route
    const partial = buildStarterRoutes('coxs-bazar', [COXS_PLACES[0]!, COXS_PLACES[2]!]);
    expect(partial).toHaveLength(1);
    expect(partial[0]!.origin.id).toBe(COXS_PLACES[0]!.id);
    expect(partial[0]!.destination.id).toBe(COXS_PLACES[2]!.id);
    expect(partial[0]!.checkpoints).toEqual([]);

    // Does not match places belonging to a different destinationSlug
    const wrongDest = COXS_PLACES.map((p) => ({ ...p, destinationSlug: 'sylhet' }));
    expect(buildStarterRoutes('coxs-bazar', wrongDest)).toEqual([]);
  });
});

describe('planner-format', () => {
  it('toRealMapPlace maps ListedPlannerPlaceDto cleanly without inventing fields', () => {
    const dto: ListedPlannerPlaceDto = {
      id: 'hotel:1',
      name: 'Sea Pearl Resort',
      nameBn: 'সি পার্ল রিসোর্ট',
      destinationSlug: 'coxs-bazar',
      destinationName: "Cox's Bazar",
      category: 'TOURIST_SPOT',
      kind: 'COASTLINE_LISTING',
      listingType: 'STAY',
      subtitle: null,
      description: 'Beachfront stay',
      latitude: 21.21,
      longitude: 92.04,
      imageUrl: 'https://example.com/hotel.jpg',
      href: '/l/hotel-sea-pearl',
      bookHref: '/l/hotel-sea-pearl/book',
      listingPublicId: 'LST-1',
      fromPriceMinor: 450000,
      currency: 'BDT',
      ratingAvg: 4.7,
      ratingCount: 19,
    };

    const mapped = toRealMapPlace(dto);
    expect(mapped).toEqual({
      id: 'hotel:1',
      name: 'Sea Pearl Resort',
      nameBn: 'সি পার্ল রিসোর্ট',
      category: 'TOURIST_SPOT',
      subtitle: "Cox's Bazar",
      latitude: 21.21,
      longitude: 92.04,
      sourceName: 'Coastline',
      href: '/l/hotel-sea-pearl',
      kind: 'COASTLINE_LISTING',
      listingPublicId: 'LST-1',
      imageUrl: 'https://example.com/hotel.jpg',
      fromPriceMinor: 450000,
      currency: 'BDT',
      ratingAvg: 4.7,
      ratingCount: 19,
      bookHref: '/l/hotel-sea-pearl/book',
      listingType: 'STAY',
    });
  });

  it('formatPlannerDistance and formatPlannerDuration localize numbers and units to Bangla', () => {
    expect(formatPlannerDistance(null, 'en')).toBeNull();
    expect(formatPlannerDistance(450, 'en')).toBe('450 m');
    expect(formatPlannerDistance(450, 'bn')).toBe('৪৫০ মি');
    expect(formatPlannerDistance(24500, 'en')).toBe('24.5 km');
    expect(formatPlannerDistance(24500, 'bn')).toBe('২৪.৫ কিমি');

    expect(formatPlannerDuration(null, 'en')).toBeNull();
    expect(formatPlannerDuration(1500, 'en')).toBe('25 min');
    expect(formatPlannerDuration(1500, 'bn')).toBe('২৫ মিনিট');
    expect(formatPlannerDuration(5400, 'en')).toBe('1h 30m');
    expect(formatPlannerDuration(5400, 'bn')).toBe('১ ঘণ্টা ৩০ মিনিট');
    expect(formatPlannerDuration(7200, 'en')).toBe('2h');
    expect(formatPlannerDuration(7200, 'bn')).toBe('২ ঘণ্টা');
  });

  it('formatPlannerPrice omits missing or zero prices and formats positive minor units', () => {
    expect(formatPlannerPrice(null, 'BDT', 'en')).toBeNull();
    expect(formatPlannerPrice(undefined, 'BDT', 'bn')).toBeNull();
    expect(formatPlannerPrice(0, 'BDT', 'en')).toBeNull();
    expect(formatPlannerPrice(450000, 'BDT', 'en')).toBe('Tk 4,500');
    expect(formatPlannerPrice(450000, 'BDT', 'bn')).toBe('৳৪,৫০০');
  });

  it('dedupeSearchResults collapses duplicate names within ~150m while keeping distinct locations', () => {
    const results = [
      { id: '1', name: 'Laboni Beach', latitude: 21.4285, longitude: 91.9705 },
      { id: '2', name: '  laboni   beach ', latitude: 21.4289, longitude: 91.9709 }, // ~60m away
      { id: '3', name: 'Laboni Beach', latitude: 21.435, longitude: 91.975 }, // >800m away
      { id: '4', name: 'Sugandha Beach', latitude: 21.4285, longitude: 91.9705 }, // same spot, different name
    ];

    const deduped = dedupeSearchResults(results);
    expect(deduped.map((r) => r.id)).toEqual(['1', '3', '4']);
  });
});

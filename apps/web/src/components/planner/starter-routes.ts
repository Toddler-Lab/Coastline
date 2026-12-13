import type { ListedPlannerPlaceDto } from '@coastline/api-contracts';
import { toRealMapPlace } from './planner-format';
import type { RealMapPlace } from './tour-planner-map-inner';

export interface StarterDayRoute {
  id: string;
  destinationSlug: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  origin: RealMapPlace;
  checkpoints: RealMapPlace[];
  destination: RealMapPlace;
}

interface PlaceMatcher {
  slugs: readonly string[];
  names: readonly string[];
}

interface StarterRouteTemplate {
  id: string;
  destinationSlug: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  origin: PlaceMatcher;
  checkpoints: readonly PlaceMatcher[];
  destination: PlaceMatcher;
}

const STARTER_ROUTE_TEMPLATES: readonly StarterRouteTemplate[] = [
  {
    id: 'coxs-bazar-marine-drive',
    destinationSlug: 'coxs-bazar',
    titleEn: 'Marine Drive Coast',
    titleBn: 'মেরিন ড্রাইভ উপকূল',
    subtitleEn: 'Laboni Beach via Himchari cliffs to Inani',
    subtitleBn: 'লাবণী সৈকত থেকে হিমছড়ি হয়ে ইনানী',
    origin: { slugs: ['laboni-beach'], names: ['laboni beach'] },
    checkpoints: [{ slugs: ['himchari'], names: ['himchari'] }],
    destination: { slugs: ['inani-beach'], names: ['inani beach'] },
  },
  {
    id: 'coxs-bazar-inani-sunset',
    destinationSlug: 'coxs-bazar',
    titleEn: 'Inani & Patuartek Sunset',
    titleBn: 'ইনানী ও পাটুয়ারটেক সূর্যাস্ত',
    subtitleEn: 'Sugandha shoreline down to Patuartek coral rocks',
    subtitleBn: 'সুগন্ধা সৈকত থেকে পাটুয়ারটেক প্রবাল সৈকত',
    origin: { slugs: ['sugandha-beach'], names: ['sugandha beach'] },
    checkpoints: [{ slugs: ['inani-beach'], names: ['inani beach'] }],
    destination: { slugs: ['patuartek'], names: ['patuartek'] },
  },
  {
    id: 'sylhet-ratargul-jaflong',
    destinationSlug: 'sylhet',
    titleEn: 'Ratargul & Jaflong',
    titleBn: 'রাতারগুল ও জাফলং',
    subtitleEn: 'Freshwater swamp forest to Piyain riverbanks',
    subtitleBn: 'রাতারগুল জলাবন থেকে জাফলং নদী',
    origin: { slugs: ['ratargul'], names: ['ratargul'] },
    checkpoints: [],
    destination: { slugs: ['jaflong'], names: ['jaflong'] },
  },
  {
    id: 'sylhet-stone-rivers',
    destinationSlug: 'sylhet',
    titleEn: 'Stone Rivers Trail',
    titleBn: 'পাথরের নদীর পথ',
    subtitleEn: 'Sada Pathor delta across to Bichanakandi',
    subtitleBn: 'সাদা পাথর থেকে বিছানাকান্দি',
    origin: { slugs: ['sada-pathor'], names: ['sada pathor'] },
    checkpoints: [],
    destination: { slugs: ['bichanakandi'], names: ['bichanakandi'] },
  },
  {
    id: 'rangamati-kaptai-lake',
    destinationSlug: 'rangamati',
    titleEn: 'Kaptai Lake & Shuvolong',
    titleBn: 'কাপ্তাই হ্রদ ও শুভলং',
    subtitleEn: 'Hanging Bridge across the lake to Shuvolong',
    subtitleBn: 'ঝুলন্ত সেতু থেকে কাপ্তাই হ্রদ হয়ে শুভলং',
    origin: { slugs: ['hanging-bridge'], names: ['hanging bridge'] },
    checkpoints: [{ slugs: ['kaptai-lake'], names: ['kaptai lake'] }],
    destination: { slugs: ['shuvolong'], names: ['shuvolong'] },
  },
  {
    id: 'rangamati-sajek-ridge',
    destinationSlug: 'rangamati',
    titleEn: 'Kaptai to Sajek Ridge',
    titleBn: 'কাপ্তাই থেকে সাজেক পাহাড়',
    subtitleEn: 'Lakeside waters north to cloud-topped Sajek',
    subtitleBn: 'কাপ্তাই হ্রদ থেকে মেঘের সাজেক ভ্যালি',
    origin: { slugs: ['kaptai-lake'], names: ['kaptai lake'] },
    checkpoints: [],
    destination: { slugs: ['sajek-valley'], names: ['sajek valley'] },
  },
  {
    id: 'bandarban-nilgiri-ridge',
    destinationSlug: 'bandarban',
    titleEn: 'Nilgiri Ridge Drive',
    titleBn: 'নীলগিরি পাহাড় যাত্রা',
    subtitleEn: 'Nilachal viewpoint via Chimbuk to Nilgiri',
    subtitleBn: 'নীলাচল থেকে চিম্বুক হয়ে নীলগিরি',
    origin: { slugs: ['nilachal'], names: ['nilachal'] },
    checkpoints: [{ slugs: ['chimbuk'], names: ['chimbuk'] }],
    destination: { slugs: ['nilgiri'], names: ['nilgiri'] },
  },
  {
    id: 'bandarban-boga-nafakhum',
    destinationSlug: 'bandarban',
    titleEn: 'Boga Lake & Nafakhum',
    titleBn: 'বগা লেক ও নাফাখুম',
    subtitleEn: 'High-altitude lake towards Sangu cascades',
    subtitleBn: 'বগা লেক থেকে সাঙ্গুর নাফাখুম ঝরনা',
    origin: { slugs: ['boga-lake'], names: ['boga lake'] },
    checkpoints: [],
    destination: { slugs: ['nafakhum'], names: ['nafakhum'] },
  },
  {
    id: 'sundarbans-mangrove-gateways',
    destinationSlug: 'sundarbans',
    titleEn: 'Mangrove Gateways',
    titleBn: 'ম্যানগ্রোভ প্রবেশপথ',
    subtitleEn: 'Karamjal boardwalk down to Harbaria Eco-Park',
    subtitleBn: 'করমজল থেকে হাড়বাড়িয়া ইকোপার্ক',
    origin: { slugs: ['karamjal'], names: ['karamjal'] },
    checkpoints: [],
    destination: { slugs: ['harbaria'], names: ['harbaria'] },
  },
  {
    id: 'sundarbans-sanctuary-cruise',
    destinationSlug: 'sundarbans',
    titleEn: 'Southern Sanctuary Cruise',
    titleBn: 'দক্ষিণ অভয়ারণ্য নৌপথ',
    subtitleEn: 'Katka meadows across to Hiron Point estuary',
    subtitleBn: 'কটকা অভয়ারণ্য থেকে হিরণ পয়েন্ট',
    origin: { slugs: ['katka'], names: ['katka'] },
    checkpoints: [],
    destination: { slugs: ['hiron-point'], names: ['hiron point'] },
  },
];

function findCatalogMatch(
  places: ListedPlannerPlaceDto[],
  matcher: PlaceMatcher,
): ListedPlannerPlaceDto | null {
  for (const slug of matcher.slugs) {
    const bySlug = places.find(
      (p) =>
        Number.isFinite(p.latitude) &&
        Number.isFinite(p.longitude) &&
        (p.href.endsWith(`/s/${slug}`) || p.id === `spot:${slug}` || p.id.endsWith(`:${slug}`)),
    );
    if (bySlug) return bySlug;
  }

  for (const nameNeedle of matcher.names) {
    const normalized = nameNeedle.trim().toLowerCase();
    const byName = places.find(
      (p) =>
        Number.isFinite(p.latitude) &&
        Number.isFinite(p.longitude) &&
        p.name.trim().toLowerCase().includes(normalized),
    );
    if (byName) return byName;
  }

  return null;
}

/**
 * Derives 1–2 curated starter day routes for a destination strictly from the
 * places currently present in the catalog, omitting routes with missing endpoints.
 */
export function buildStarterRoutes(
  destinationSlug: string,
  places: ListedPlannerPlaceDto[],
): StarterDayRoute[] {
  const destPlaces = places.filter((p) => p.destinationSlug === destinationSlug);
  if (destPlaces.length === 0) return [];

  const routes: StarterDayRoute[] = [];
  for (const template of STARTER_ROUTE_TEMPLATES) {
    if (template.destinationSlug !== destinationSlug) continue;

    const originDto = findCatalogMatch(destPlaces, template.origin);
    const destDto = findCatalogMatch(destPlaces, template.destination);
    if (!originDto || !destDto || originDto.id === destDto.id) {
      continue;
    }

    const usedIds = new Set<string>([originDto.id, destDto.id]);
    const checkpoints: RealMapPlace[] = [];
    for (const cpMatcher of template.checkpoints) {
      const cpDto = findCatalogMatch(destPlaces, cpMatcher);
      if (cpDto && !usedIds.has(cpDto.id)) {
        usedIds.add(cpDto.id);
        checkpoints.push(toRealMapPlace(cpDto));
      }
    }

    routes.push({
      id: template.id,
      destinationSlug,
      titleEn: template.titleEn,
      titleBn: template.titleBn,
      subtitleEn: template.subtitleEn,
      subtitleBn: template.subtitleBn,
      origin: toRealMapPlace(originDto),
      checkpoints,
      destination: toRealMapPlace(destDto),
    });
  }

  return routes;
}

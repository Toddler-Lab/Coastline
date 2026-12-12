import { describe, expect, it } from 'vitest';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import {
  BANGLADESH_TOURIST_DESTINATIONS,
  MAP_VIEWBOX,
  mergeMapDestinations,
  projectBangladeshPoint,
  resolvePinCollisions,
} from './bangladesh-destinations';

const LIVE_FIXTURES: DestinationSummaryDto[] = [
  {
    slug: 'coxs-bazar',
    name: "Cox's Bazar",
    nameBn: 'কক্সবাজার',
    tagline: 'Sea, sand and the Marine Drive',
    accent: 'SEA',
    latitude: 21.385,
    longitude: 91.995,
    mapZoom: 13,
    spotCount: 6,
    services: { stay: 3, food: 3, sunbeds: 6 },
    topAlert: null,
  },
  {
    slug: 'sundarbans',
    name: 'Sundarbans',
    nameBn: 'সুন্দরবন',
    tagline: 'Mangrove creeks and river cruises',
    accent: 'FOREST',
    latitude: 22.05,
    longitude: 89.55,
    mapZoom: 11,
    spotCount: 2,
    services: { stay: 1, food: 1, sunbeds: 0 },
    topAlert: null,
  },
];

describe('bangladesh-destinations', () => {
  it('ships at least 20 curated destinations spanning all 8 divisions with unique slugs and EN/BN copy', () => {
    expect(MAP_VIEWBOX).toBe('-10 -10 448 632');
    expect(BANGLADESH_TOURIST_DESTINATIONS.length).toBeGreaterThanOrEqual(20);

    const slugs = new Set(BANGLADESH_TOURIST_DESTINATIONS.map((d) => d.slug));
    expect(slugs.size).toBe(BANGLADESH_TOURIST_DESTINATIONS.length);

    const divisions = new Set(BANGLADESH_TOURIST_DESTINATIONS.map((d) => d.divisionId));
    expect(divisions).toEqual(new Set(['1', '2', '3', '4', '5', '6', '7', '8']));

    for (const dest of BANGLADESH_TOURIST_DESTINATIONS) {
      expect(dest.name.trim().length).toBeGreaterThan(0);
      expect(dest.nameBn.trim().length).toBeGreaterThan(0);
      expect(dest.tagline.trim().length).toBeGreaterThan(0);
      expect(dest.taglineBn.trim().length).toBeGreaterThan(0);
      expect(dest.highlights.length).toBeGreaterThan(0);
      expect(dest.highlightsBn.length).toBe(dest.highlights.length);
    }
  });

  it('projects geographic coordinates onto the Bangladesh SVG bounding box accurately and safely', () => {
    const panchagarh = projectBangladeshPoint(26.335, 88.552);
    const dhaka = projectBangladeshPoint(23.81, 90.412);
    const coxs = projectBangladeshPoint(21.427, 92.006);
    const sundarbans = projectBangladeshPoint(22.05, 89.55);
    const saintMartins = projectBangladeshPoint(20.627, 92.323);

    expect(panchagarh.x).toBeLessThan(80);
    expect(panchagarh.y).toBeLessThan(60);

    expect(dhaka.x).toBeGreaterThan(190);
    expect(dhaka.x).toBeLessThan(250);
    expect(dhaka.y).toBeGreaterThan(250);
    expect(dhaka.y).toBeLessThan(330);

    expect(coxs.x).toBeGreaterThan(330);
    expect(coxs.y).toBeGreaterThan(500);

    // Sundarbans sits in the southwestern mangrove delta
    expect(sundarbans.x).toBeGreaterThan(100);
    expect(sundarbans.x).toBeLessThan(190);
    expect(sundarbans.y).toBeGreaterThan(430);

    // Offshore Saint Martin's Island clamps safely inside the expanded viewBox
    expect(saintMartins.y).toBeLessThanOrEqual(614);
    expect(saintMartins.x).toBeLessThanOrEqual(424);
  });

  it('nudges overlapping pins apart to at least minDist', () => {
    const resolved = resolvePinCollisions(
      [
        { id: 'a', x: 200, y: 200 },
        { id: 'b', x: 201, y: 200 },
        { id: 'c', x: 350, y: 400 },
      ],
      18,
    );
    const dx = resolved[0]!.x - resolved[1]!.x;
    const dy = resolved[0]!.y - resolved[1]!.y;
    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(17.9);
    expect(resolved[2]).toEqual({ id: 'c', x: 350, y: 400 });
  });

  it('merges live destinations (including sundarbans and arbitrary future admin destinations)', () => {
    const unknownAdminDest: DestinationSummaryDto = {
      slug: 'kuakata-new-admin',
      name: 'Kuakata New Admin',
      nameBn: 'কুয়াকাটা নতুন',
      tagline: 'Admin-added coastal spot',
      accent: 'SEA',
      latitude: 21.821,
      longitude: 90.121,
      mapZoom: 12,
      spotCount: 4,
      services: { stay: 2, food: 1, sunbeds: 1 },
      topAlert: null,
    };

    const merged = mergeMapDestinations([...LIVE_FIXTURES, unknownAdminDest]);

    const coxs = merged.find((d) => d.slug === 'coxs-bazar');
    expect(coxs?.status).toBe('live');
    expect(coxs?.live?.spotCount).toBe(6);

    const sundarbans = merged.find((d) => d.slug === 'sundarbans');
    expect(sundarbans?.status).toBe('live');
    expect(sundarbans?.divisionId).toBe('4');

    const kuakata = merged.find((d) => d.slug === 'kuakata');
    expect(kuakata?.status).toBe('coming-soon');
    expect(kuakata?.live).toBeUndefined();

    const adminAdded = merged.find((d) => d.slug === 'kuakata-new-admin');
    expect(adminAdded?.status).toBe('live');
    expect(adminAdded?.live?.spotCount).toBe(4);
    expect(adminAdded?.districtSlug).toBe('barguna');
    expect(adminAdded?.divisionId).toBe('1');
    expect(adminAdded?.x).toBeGreaterThan(150);
    expect(adminAdded?.y).toBeGreaterThan(450);
  });
});

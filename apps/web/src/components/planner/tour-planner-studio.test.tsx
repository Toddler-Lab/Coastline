import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PlannerCatalogResponse } from '@coastline/api-contracts';
import { LanguageProvider } from '@/components/patterns/language';
import { computeTourRoute } from '@/lib/tour-planner-api';
import type { RealMapPlace, TourPlannerMapProps } from './tour-planner-map-inner';
import { TourPlannerStudio } from './tour-planner-studio';

const MOCK_PLACE_A: RealMapPlace = {
  id: 'map:laboni:21.4285,91.9705',
  name: 'Laboni Beach',
  category: 'TOURIST_SPOT',
  subtitle: 'Beach',
  latitude: 21.4285,
  longitude: 91.9705,
  sourceName: 'OpenStreetMap',
};

const MOCK_PLACE_B: RealMapPlace = {
  id: 'map:inani:21.2135,92.0480',
  name: 'Inani Beach',
  category: 'TOURIST_SPOT',
  subtitle: 'Beach',
  latitude: 21.2135,
  longitude: 92.048,
  sourceName: 'OpenStreetMap',
};

vi.mock('./tour-planner-map', () => ({
  TourPlannerMap: ({ onClickMapPlace }: TourPlannerMapProps) => (
    <div data-testid="mock-tour-planner-map">
      <button type="button" onClick={() => onClickMapPlace?.(MOCK_PLACE_A)}>
        Click Map Laboni
      </button>
      <button type="button" onClick={() => onClickMapPlace?.(MOCK_PLACE_B)}>
        Click Map Inani
      </button>
    </div>
  ),
}));

vi.mock('@/lib/tour-planner-api', () => ({
  geocodeTourPlaces: vi.fn().mockResolvedValue([]),
  getTourPlannerPresets: vi.fn().mockResolvedValue([]),
  computeTourRoute: vi.fn().mockResolvedValue({
    geometry: {
      type: 'LineString',
      coordinates: [
        [91.9705, 21.4285],
        [92.048, 21.2135],
      ],
    },
    geometrySource: 'OSRM (OpenStreetMap road network)',
    attribution: '© OpenStreetMap contributors',
    isDemoGeometry: false,
    distanceMeters: 24500,
    durationSeconds: 2600,
    candidates: [
      {
        candidateId: 'osm:node:123',
        name: 'Mermaid Cafe Marine Drive',
        nameBn: null,
        category: 'FOOD',
        kind: 'GENERAL_PLACE',
        latitude: 21.345,
        longitude: 92.021,
        description: 'Coastal cafe',
        distanceFromRouteMeters: 180,
        routeProgress: 0.45,
        source: {
          name: 'OpenStreetMap',
          ref: 'node/123',
          url: 'https://www.openstreetmap.org/node/123',
          attribution: '© OpenStreetMap contributors',
          retrievedAt: '2026-12-04T12:00:00Z',
        },
        freshness: 'RECENT',
        listingPublicId: null,
      },
    ],
    limitations: [],
    externalNavigationUrl: 'https://www.google.com/maps/dir/?api=1',
  }),
  createSharedTourRoute: vi.fn(),
}));

vi.mock('@/lib/rides-api', () => ({
  listMyRideJobs: vi.fn().mockResolvedValue([]),
  attachRouteToRideJob: vi.fn(),
}));

const MOCK_CATALOG: PlannerCatalogResponse = {
  destinations: [
    {
      slug: 'coxs-bazar',
      name: "Cox's Bazar",
      nameBn: 'কক্সবাজার',
      accent: 'SEA',
      latitude: 21.422,
      longitude: 91.978,
      mapZoom: 13,
      placeCount: 0,
    },
  ],
  places: [],
};

describe('TourPlannerStudio', () => {
  it('opens action card when clicking real map place names, computes route, and adds along-route food stop', async () => {
    render(
      <LanguageProvider initial="en">
        <TourPlannerStudio initialCatalog={MOCK_CATALOG} />
      </LanguageProvider>,
    );

    // Click real map name 'Laboni Beach' -> Set as Start (A)
    fireEvent.click(screen.getByRole('button', { name: 'Click Map Laboni' }));
    expect(screen.getByText('Laboni Beach')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start (A)' }));

    // Click real map name 'Inani Beach' -> Set as End (B)
    fireEvent.click(screen.getByRole('button', { name: 'Click Map Inani' }));
    fireEvent.click(screen.getByRole('button', { name: 'End (B)' }));

    // Route computes and real along-the-road food shop appears
    await waitFor(() => {
      expect(screen.getByText(/24\.5 km/)).toBeTruthy();
      expect(screen.getByText('Mermaid Cafe Marine Drive')).toBeTruthy();
    });

    // Add real along-the-road food shop as checkpoint and confirm reroute includes it
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Remove Mermaid Cafe Marine Drive' })).toBeTruthy();
      expect(vi.mocked(computeTourRoute)).toHaveBeenLastCalledWith(
        expect.objectContaining({
          checkpoints: expect.arrayContaining([
            expect.objectContaining({ name: 'Mermaid Cafe Marine Drive' }),
          ]),
        }),
      );
    });
  });
});

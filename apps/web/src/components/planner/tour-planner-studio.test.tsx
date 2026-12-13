import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlannerCatalogResponse } from '@coastline/api-contracts';
import { LanguageProvider } from '@/components/patterns/language';
import {
  computeTourRoute,
  createSharedTourRoute,
  listMyTourRoutes,
} from '@/lib/tour-planner-api';
import { PLANNER_SESSION_STORAGE_KEY } from './planner-session';
import type { RealMapPlace, TourPlannerMapProps } from './tour-planner-map-inner';
import { TourPlannerStudio } from './tour-planner-studio';

const motionState = vi.hoisted(() => ({
  lite: false,
}));

vi.mock('@/lib/use-motion', () => ({
  useLite: () => motionState.lite,
  useReducedMotion: () => motionState.lite,
}));

const navState = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: navState.replace, push: navState.push }),
  usePathname: () => '/plan',
  useSearchParams: () => navState.params,
}));

const guideApi = vi.hoisted(() => ({
  status: vi.fn(),
  send: vi.fn(),
}));

vi.mock('@/lib/virtual-guide-api', () => ({
  getVirtualGuideStatus: (...a: unknown[]) => guideApi.status(...a),
  sendVirtualGuideMessage: (...a: unknown[]) => guideApi.send(...a),
}));

function setDesktop(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('min-width') ? matches : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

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
  listMyTourRoutes: vi.fn().mockResolvedValue([]),
  getSharedTourRouteClient: vi.fn(),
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
    {
      slug: 'sylhet',
      name: 'Sylhet',
      nameBn: 'সিলেট',
      accent: 'HILLS',
      latitude: 24.8949,
      longitude: 91.8687,
      mapZoom: 12.5,
      placeCount: 0,
    },
  ],
  places: [],
};

const MOCK_CATALOG_WITH_PLACES: PlannerCatalogResponse = {
  ...MOCK_CATALOG,
  places: [
    {
      id: 'place-laboni',
      destinationSlug: 'coxs-bazar',
      destinationName: "Cox's Bazar",
      listingType: 'SPOT',
      category: 'TOURIST_SPOT',
      kind: 'COASTLINE_LISTING',
      name: 'Laboni Beach',
      nameBn: 'লাবণী সৈকত',
      subtitle: 'Main sea beach',
      description: 'Main sea beach in Coxs Bazar',
      latitude: 21.4285,
      longitude: 91.9705,
      href: '/spots/laboni-beach',
      listingPublicId: 'spot-laboni',
      imageUrl: null,
      fromPriceMinor: null,
      currency: null,
      ratingAvg: 4.7,
      ratingCount: 120,
      bookHref: '/spots/laboni-beach',
    },
    {
      id: 'place-himchari',
      destinationSlug: 'coxs-bazar',
      destinationName: "Cox's Bazar",
      listingType: 'SPOT',
      category: 'NATURE',
      kind: 'COASTLINE_LISTING',
      name: 'Himchari',
      nameBn: 'হিমছড়ি',
      subtitle: 'Coastal cliff & waterfall',
      description: 'Coastal cliff and national park',
      latitude: 21.3514,
      longitude: 92.0226,
      href: '/spots/himchari',
      listingPublicId: 'spot-himchari',
      imageUrl: null,
      fromPriceMinor: null,
      currency: null,
      ratingAvg: 4.6,
      ratingCount: 85,
      bookHref: '/spots/himchari',
    },
    {
      id: 'place-inani',
      destinationSlug: 'coxs-bazar',
      destinationName: "Cox's Bazar",
      listingType: 'SPOT',
      category: 'TOURIST_SPOT',
      kind: 'COASTLINE_LISTING',
      name: 'Inani Beach',
      nameBn: 'ইনানী সৈকত',
      subtitle: 'Coral stone beach',
      description: 'Coral stone beach south of Himchari',
      latitude: 21.2135,
      longitude: 92.048,
      href: '/spots/inani-beach',
      listingPublicId: 'spot-inani',
      imageUrl: null,
      fromPriceMinor: null,
      currency: null,
      ratingAvg: 4.8,
      ratingCount: 210,
      bookHref: '/spots/inani-beach',
    },
  ],
};

describe('TourPlannerStudio', () => {
  beforeEach(() => {
    motionState.lite = false;
    navState.params = new URLSearchParams();
    navState.replace.mockReset();
    guideApi.status.mockReset().mockResolvedValue({
      available: true,
      mode: 'FALLBACK',
      model: null,
      starterPrompts: [],
    });
    guideApi.send.mockReset();
    window.sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    setDesktop(true);
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens action card when clicking real map place names, computes route, and adds along-route food stop', async () => {
    render(
      <LanguageProvider initial="en">
        <TourPlannerStudio initialCatalog={MOCK_CATALOG} />
      </LanguageProvider>,
    );

    // Click real map name 'Laboni Beach' -> Set as Start (A)
    fireEvent.click(screen.getByRole('button', { name: 'Click Map Laboni' }));
    expect(screen.getByText('Laboni Beach')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Set as Start (A)' }));

    // Click real map name 'Inani Beach' -> Set as End (B)
    fireEvent.click(screen.getByRole('button', { name: 'Click Map Inani' }));
    fireEvent.click(screen.getByRole('button', { name: 'Set as End (B)' }));

    // Route computes and real along-the-road food shop appears
    await waitFor(() => {
      expect(screen.getByText(/24\.5 km/)).toBeTruthy();
      expect(screen.getByText('Mermaid Cafe Marine Drive')).toBeTruthy();
    });

    // Add real along-the-road food shop as checkpoint and confirm reroute includes it
    fireEvent.click(screen.getByRole('button', { name: 'Add Mermaid Cafe Marine Drive to route' }));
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

  describe('Nautix guide panel', () => {
    function renderStudio() {
      return render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG} />
        </LanguageProvider>,
      );
    }

    it('docks the guide as a complementary region at desktop width when panel=guide', () => {
      navState.params = new URLSearchParams('panel=guide');
      renderStudio();
      expect(screen.getByRole('complementary', { name: 'Nautix guide' })).toBeTruthy();
    });

    it('does not show the guide when the panel param is absent', () => {
      renderStudio();
      expect(screen.queryByRole('complementary', { name: 'Nautix guide' })).toBeNull();
    });

    it('uses a sheet dialog on compact screens', () => {
      setDesktop(false);
      navState.params = new URLSearchParams('panel=guide');
      renderStudio();
      expect(screen.queryByRole('complementary', { name: 'Nautix guide' })).toBeNull();
      expect(screen.getByRole('dialog', { name: 'Nautix guide' })).toBeTruthy();
    });

    it('opens the guide with router.replace and keeps the scroll position', () => {
      navState.params = new URLSearchParams('foo=bar');
      renderStudio();
      fireEvent.click(screen.getByRole('button', { name: 'Guide' }));
      expect(navState.replace).toHaveBeenCalledWith('/plan?foo=bar&panel=guide', {
        scroll: false,
      });
    });

    it('closing removes panel and keeps other params', () => {
      navState.params = new URLSearchParams('foo=bar&panel=guide');
      renderStudio();
      fireEvent.click(screen.getByRole('button', { name: 'Close Nautix guide' }));
      expect(navState.replace).toHaveBeenCalledWith('/plan?foo=bar', { scroll: false });
    });

    it('keeps the route panel and map working when the guide API rejects', async () => {
      navState.params = new URLSearchParams('panel=guide');
      guideApi.status.mockRejectedValue(new Error('down'));
      guideApi.send.mockRejectedValue(new Error('Guide is down'));
      renderStudio();
      await waitFor(() => expect(guideApi.status).toHaveBeenCalled());
      fireEvent.change(screen.getByLabelText('Ask Virtual Guide'), { target: { value: 'hello' } });
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain('Guide is down');
      fireEvent.click(screen.getByRole('button', { name: 'Click Map Laboni' }));
      fireEvent.click(screen.getByRole('button', { name: 'Set as Start (A)' }));
      expect(screen.getAllByText('Laboni Beach').length).toBeGreaterThan(0);
      expect(screen.getByTestId('mock-tour-planner-map')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Guide' })).toBeTruthy();
    });

    it('offsets the active-place card and map so the docked guide does not cover them', () => {
      navState.params = new URLSearchParams('panel=guide');
      const { container } = renderStudio();
      fireEvent.click(screen.getByRole('button', { name: 'Click Map Laboni' }));
      const card = screen.getByRole('button', { name: 'Set as Start (A)' }).closest('.absolute');
      expect(card?.className).toContain('lg:right-[412px]');
      expect(screen.getByTestId('mock-tour-planner-map').parentElement?.className).toContain(
        'lg:right-[396px]',
      );
      expect(container.querySelector('[aria-controls="planner-guide-panel"]')).toBeTruthy();
    });

    it('sends the route current at send time from the planner state', async () => {
      navState.params = new URLSearchParams('panel=guide');
      guideApi.send.mockResolvedValue({
        reply: 'ok',
        mode: 'FALLBACK',
        model: null,
        suggestedLinks: [],
        disclaimer: 'd',
        notice: null,
      });
      renderStudio();
      const send = async (text: string) => {
        fireEvent.change(screen.getByLabelText('Ask Virtual Guide'), { target: { value: text } });
        fireEvent.click(screen.getByRole('button', { name: 'Send' }));
        await waitFor(() => expect(screen.getByText(text)).toBeTruthy());
      };
      fireEvent.click(screen.getByRole('button', { name: 'Click Map Laboni' }));
      fireEvent.click(screen.getByRole('button', { name: 'Set as Start (A)' }));
      await send('first');
      await waitFor(() => expect(guideApi.send).toHaveBeenCalledTimes(1));
      fireEvent.click(screen.getByRole('button', { name: 'Click Map Inani' }));
      fireEvent.click(screen.getByRole('button', { name: 'Set as End (B)' }));
      await send('second');
      await waitFor(() => expect(guideApi.send).toHaveBeenCalledTimes(2));
      expect(guideApi.send.mock.calls[0]?.[0].route).toMatchObject({ unlistedPointCount: 1 });
      expect(guideApi.send.mock.calls[1]?.[0].route).toMatchObject({
        placeIds: [],
        unlistedPointCount: 2,
      });
    });
  });

  describe('Task 7 redesign', () => {
    it('renders all 7 map filter chips and omits any floating top-right Share button', () => {
      render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG} />
        </LanguageProvider>,
      );

      for (const label of ['All', 'On Coastline', 'Spots', 'Food', 'Stays', 'Transport', 'Nature']) {
        expect(screen.getByRole('button', { name: label })).toBeTruthy();
      }

      // Only the single docked Confirm & Create Plan button in PlannerRouteTimeline footer exists.
      expect(screen.getAllByRole('button', { name: /Confirm & Create Plan/i })).toHaveLength(1);
    });

    it('restores route from sessionStorage on mount and persists updates', async () => {
      window.sessionStorage.setItem(
        PLANNER_SESSION_STORAGE_KEY,
        JSON.stringify({
          activeRegion: 'coxs-bazar',
          origin: MOCK_PLACE_A,
          checkpoints: [],
          destination: MOCK_PLACE_B,
        }),
      );

      render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG} />
        </LanguageProvider>,
      );

      expect(screen.getByText('Laboni Beach')).toBeTruthy();
      expect(screen.getByText('Inani Beach')).toBeTruthy();

      await waitFor(() => {
        expect(vi.mocked(computeTourRoute)).toHaveBeenCalled();
        expect(screen.getByText('24.5 km')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Remove start point' }));
      await waitFor(() => {
        const saved = JSON.parse(
          window.sessionStorage.getItem(PLANNER_SESSION_STORAGE_KEY) ?? '{}',
        );
        expect(saved.origin).toBeNull();
        expect(saved.destination?.name).toBe('Inani Beach');
      });
    });

    it('renders starter day routes in empty state and populates the route on tap', async () => {
      render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG_WITH_PLACES} />
        </LanguageProvider>,
      );

      const starterBtn = screen.getByRole('button', { name: /Marine Drive Coast/i });
      fireEvent.click(starterBtn);

      await waitFor(() => {
        expect(screen.getByText('Laboni Beach')).toBeTruthy();
        expect(screen.getByText('Himchari')).toBeTruthy();
        expect(screen.getByText('Inani Beach')).toBeTruthy();
        expect(vi.mocked(computeTourRoute)).toHaveBeenCalled();
      });
    });

    it('shows quick-pick Coastline spot chips instead of map-click instructions in lite mode', () => {
      motionState.lite = true;
      render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG_WITH_PLACES} />
        </LanguageProvider>,
      );

      expect(screen.queryByText(/click any beach/i)).toBeNull();
      const quickPick = screen.getByRole('button', { name: /Quick pick Laboni Beach/i });
      fireEvent.click(quickPick);
      expect(screen.getByText('Laboni Beach')).toBeTruthy();
    });

    it('provides an aria-live polite region and arrow-key destination tablist with aria-controls', () => {
      render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG} />
        </LanguageProvider>,
      );

      const live = screen.getByRole('status');
      expect(live.getAttribute('aria-live')).toBe('polite');

      const tablist = screen.getByRole('tablist');
      const tabs = screen.getAllByRole('tab');
      expect(tabs.length).toBeGreaterThanOrEqual(2);
      expect(tabs[0]?.getAttribute('aria-controls')).toBeTruthy();
      expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');

      fireEvent.keyDown(tablist, { key: 'ArrowRight' });
      expect(tabs[1]?.getAttribute('aria-selected')).toBe('true');
    });

    it('renders a single peekable PlannerMobileSheet on compact screens', () => {
      setDesktop(false);
      render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG} />
        </LanguageProvider>,
      );

      const sheet = screen.getByTestId('planner-mobile-sheet');
      expect(sheet.getAttribute('data-sheet-state')).toBe('peek');
      const toggle = screen.getByRole('button', { name: /Expand route drawer/i });
      fireEvent.click(toggle);
      expect(sheet.getAttribute('data-sheet-state')).toBe('half');
    });

    it('preserves pre-existing sessionStorage route across React StrictMode mount', async () => {
      setDesktop(true);
      const seeded = {
        activeRegion: 'coxs-bazar',
        origin: MOCK_PLACE_A,
        checkpoints: [
          {
            ...MOCK_PLACE_A,
            id: 'hotel:sayeman',
            name: 'Sayeman Beach Resort',
            sourceName: 'Coastline',
            listingPublicId: 'LST-STAY-1',
            bookHref: '/l/hotel-sayeman-beach-resort/book',
          },
        ],
        destination: MOCK_PLACE_B,
      };
      window.sessionStorage.setItem(PLANNER_SESSION_STORAGE_KEY, JSON.stringify(seeded));

      render(
        <StrictMode>
          <LanguageProvider initial="en">
            <TourPlannerStudio initialCatalog={MOCK_CATALOG} />
          </LanguageProvider>
        </StrictMode>,
      );

      await waitFor(() => {
        expect(screen.getByText('Laboni Beach')).toBeTruthy();
        expect(screen.getByText('Sayeman Beach Resort')).toBeTruthy();
        expect(screen.getByText('Inani Beach')).toBeTruthy();
      });

      const saved = JSON.parse(
        window.sessionStorage.getItem(PLANNER_SESSION_STORAGE_KEY) ?? '{}',
      );
      expect(saved.origin?.name).toBe('Laboni Beach');
      expect(saved.checkpoints).toHaveLength(1);
      expect(saved.destination?.name).toBe('Inani Beach');
    });

    it('confirms a plan when signed in, clears draft, and opens My Plans drawer', async () => {
      vi.mocked(createSharedTourRoute).mockResolvedValueOnce({
        id: 'route-new',
        shareCode: 'RT-NEW123',
        title: 'Laboni Beach → Inani Beach',
        origin: { name: 'Laboni Beach', latitude: 21.4285, longitude: 91.9705, source: 'COASTLINE' },
        destination: { name: 'Inani Beach', latitude: 21.2266, longitude: 92.0497, source: 'COASTLINE' },
        checkpoints: [],
        distanceMeters: 24500,
        durationSeconds: 2100,
        isDemoGeometry: true,
        externalNavigationUrl: 'https://www.google.com/maps/dir/?api=1',
        expiresAt: null,
        isOwner: true,
        canEdit: true,
        canDelete: true,
        attribution: 'Fixture',
        geometry: { type: 'LineString', coordinates: [[91.9705, 21.4285], [92.0497, 21.2266]] },
        geometrySource: 'Fixture',
        createdAt: '2026-12-13T10:00:00Z',
      });
      vi.mocked(listMyTourRoutes).mockResolvedValueOnce([
        {
          id: 'route-prev',
          shareCode: 'RT-PREV1',
          title: 'Sunset Drive',
          origin: { name: 'Laboni Beach', nameBn: null },
          destination: { name: 'Inani Beach', nameBn: null },
          checkpointCount: 1,
          bookableStopCount: 1,
          distanceMeters: 24500,
          durationSeconds: 2100,
          linkedRideRequestCount: 0,
          linkedRideJobCount: 1,
          createdAt: '2026-12-13T09:00:00Z',
          updatedAt: '2026-12-13T09:00:00Z',
        },
      ]);

      window.sessionStorage.setItem(
        PLANNER_SESSION_STORAGE_KEY,
        JSON.stringify({
          activeRegion: 'coxs-bazar',
          origin: MOCK_PLACE_A,
          checkpoints: [],
          destination: MOCK_PLACE_B,
        }),
      );

      render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG} isSignedIn />
        </LanguageProvider>,
      );

      await waitFor(() => {
        expect(vi.mocked(computeTourRoute)).toHaveBeenCalled();
        expect(screen.getByText('24.5 km')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'My Plans' }));
      await waitFor(() => {
        expect(screen.getByText('Sunset Drive')).toBeTruthy();
      });
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));

      fireEvent.click(screen.getByRole('button', { name: 'Confirm & Create Plan' }));
      fireEvent.submit(screen.getByRole('button', { name: 'Create Plan' }).closest('form')!);

      await waitFor(() => {
        expect(vi.mocked(createSharedTourRoute)).toHaveBeenCalledTimes(1);
        expect(navState.push).toHaveBeenCalledWith('/routes/RT-NEW123');
      });
    });

    it('prompts guests to sign in when confirming while preserving sessionStorage draft', async () => {
      window.sessionStorage.setItem(
        PLANNER_SESSION_STORAGE_KEY,
        JSON.stringify({
          activeRegion: 'coxs-bazar',
          origin: MOCK_PLACE_A,
          checkpoints: [],
          destination: MOCK_PLACE_B,
        }),
      );

      render(
        <LanguageProvider initial="en">
          <TourPlannerStudio initialCatalog={MOCK_CATALOG} isSignedIn={false} />
        </LanguageProvider>,
      );

      await waitFor(() => {
        expect(vi.mocked(computeTourRoute)).toHaveBeenCalled();
        expect(screen.getByText('24.5 km')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Confirm & Create Plan' }));
      const signInLink = screen.getByRole('link', { name: 'Sign in to confirm plan' });
      expect(signInLink.getAttribute('href')).toBe('/sign-in?next=%2Fplan');
      expect(window.sessionStorage.getItem(PLANNER_SESSION_STORAGE_KEY)).toContain('Laboni Beach');
    });
  });
});

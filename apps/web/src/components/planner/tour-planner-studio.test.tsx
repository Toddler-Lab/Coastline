import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlannerCatalogResponse } from '@coastline/api-contracts';
import { LanguageProvider } from '@/components/patterns/language';
import { computeTourRoute } from '@/lib/tour-planner-api';
import type { RealMapPlace, TourPlannerMapProps } from './tour-planner-map-inner';
import { TourPlannerStudio } from './tour-planner-studio';

const navState = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: navState.replace, push: vi.fn() }),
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
  beforeEach(() => {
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
      fireEvent.click(screen.getByRole('button', { name: 'Start (A)' }));
      expect(screen.getAllByText('Laboni Beach').length).toBeGreaterThan(0);
      expect(screen.getByTestId('mock-tour-planner-map')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Guide' })).toBeTruthy();
    });

    it('offsets the active-place card and map so the docked guide does not cover them', () => {
      navState.params = new URLSearchParams('panel=guide');
      const { container } = renderStudio();
      fireEvent.click(screen.getByRole('button', { name: 'Click Map Laboni' }));
      const card = screen.getByRole('button', { name: 'Start (A)' }).closest('.absolute');
      expect(card?.className).toContain('lg:right-[412px]');
      expect(screen.getByTestId('mock-tour-planner-map').parentElement?.className).toContain(
        'lg:right-[396px]',
      );
      expect(container.querySelector('[aria-controls]')?.getAttribute('aria-controls')).toBe(
        'planner-guide-panel',
      );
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
      fireEvent.click(screen.getByRole('button', { name: 'Start (A)' }));
      await send('first');
      await waitFor(() => expect(guideApi.send).toHaveBeenCalledTimes(1));
      fireEvent.click(screen.getByRole('button', { name: 'Click Map Inani' }));
      fireEvent.click(screen.getByRole('button', { name: 'End (B)' }));
      await send('second');
      await waitFor(() => expect(guideApi.send).toHaveBeenCalledTimes(2));
      expect(guideApi.send.mock.calls[0]?.[0].route).toMatchObject({ unlistedPointCount: 1 });
      expect(guideApi.send.mock.calls[1]?.[0].route).toMatchObject({
        placeIds: [],
        unlistedPointCount: 2,
      });
    });
  });
});

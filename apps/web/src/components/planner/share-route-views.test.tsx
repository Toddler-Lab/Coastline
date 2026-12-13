import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ComputeTourRouteResponse,
  RideJobDto,
  SharedTourRouteDto,
  TourCheckpointDto,
  TourPlacePoint,
} from '@coastline/api-contracts';
import { LanguageProvider } from '@/components/patterns/language';
import { listMyRideJobs } from '@/lib/rides-api';
import { createSharedTourRoute } from '@/lib/tour-planner-api';
import { loadPlannerSession, PLANNER_SESSION_STORAGE_KEY } from './planner-session';
import { ShareRouteSheet } from './share-route-sheet';
import { SharedRouteView } from './shared-route-view';

const routerMocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: routerMocks.push,
    replace: routerMocks.replace,
    refresh: routerMocks.refresh,
  }),
}));

vi.mock('./tour-planner-map', () => ({
  TourPlannerMap: () => <div data-testid="mock-shared-route-map" />,
}));

vi.mock('./delete-shared-route-button', () => ({
  DeleteSharedRouteButton: ({ shareCode }: { shareCode: string }) => (
    <button type="button" data-testid="delete-shared-route-btn">
      Delete {shareCode}
    </button>
  ),
}));

vi.mock('@/lib/tour-planner-api', () => ({
  createSharedTourRoute: vi.fn(),
}));

vi.mock('@/lib/rides-api', () => ({
  listMyRideJobs: vi.fn(),
  attachRouteToRideJob: vi.fn(),
}));

const ORIGIN_POINT: TourPlacePoint = {
  name: 'Laboni Beach',
  nameBn: 'লাবণী সৈকত',
  subtitle: "Cox's Bazar",
  latitude: 21.4285,
  longitude: 91.9705,
  placeRef: 'place-laboni',
  source: 'COASTLINE',
};

const DESTINATION_POINT: TourPlacePoint = {
  name: 'Inani Beach',
  nameBn: 'ইনানী সৈকত',
  subtitle: 'Marine Drive',
  latitude: 21.2135,
  longitude: 92.048,
  placeRef: 'place-inani',
  source: 'OSM',
};

const CHECKPOINTS: TourCheckpointDto[] = [
  {
    id: 'cp-himchari',
    name: 'Himchari Waterfall',
    nameBn: 'হিমছড়ি ঝর্ণা',
    category: 'NATURE',
    kind: 'COASTLINE_LISTING',
    latitude: 21.3531,
    longitude: 92.0255,
    sourceName: 'Coastline',
    attribution: 'Listed on Coastline',
    listingPublicId: 'pub-himchari-1',
  },
];

const ROUTE_DATA: ComputeTourRouteResponse = {
  geometry: {
    type: 'LineString',
    coordinates: [
      [91.9705, 21.4285],
      [92.0255, 21.3531],
      [92.048, 21.2135],
    ],
  },
  geometrySource: 'OSRM (OpenStreetMap road network)',
  attribution: '© OpenStreetMap contributors',
  isDemoGeometry: false,
  distanceMeters: 24500,
  durationSeconds: 2580,
  candidates: [],
  limitations: [],
  externalNavigationUrl: 'https://www.google.com/maps/dir/?api=1&origin=21.4285,91.9705',
};

const SHARED_ROUTE: SharedTourRouteDto = {
  id: 'route-1',
  shareCode: 'COX-2026-AB12',
  title: 'Laboni Beach → Inani Beach',
  origin: ORIGIN_POINT,
  destination: DESTINATION_POINT,
  checkpoints: CHECKPOINTS,
  distanceMeters: 24500,
  durationSeconds: 2580,
  isDemoGeometry: false,
  externalNavigationUrl: 'https://www.google.com/maps/dir/?api=1&origin=21.4285,91.9705',
  expiresAt: '2026-12-30T12:00:00.000Z',
  canDelete: true,
  attribution: '© OpenStreetMap contributors',
  geometry: ROUTE_DATA.geometry,
  geometrySource: 'OSRM',
  createdAt: '2026-12-01T12:00:00.000Z',
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
    };
  }
});

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: true,
      media: '',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ShareRouteSheet', () => {
  it('does not show "No active hired rides yet" before savedRoute exists or while rides are loading', async () => {
    const ridesDeferred = deferred<RideJobDto[]>();
    vi.mocked(createSharedTourRoute).mockResolvedValue(SHARED_ROUTE);
    vi.mocked(listMyRideJobs).mockReturnValue(ridesDeferred.promise);

    render(
      <LanguageProvider initial="en">
        <ShareRouteSheet
          open
          onClose={vi.fn()}
          origin={ORIGIN_POINT}
          destination={DESTINATION_POINT}
          checkpoints={CHECKPOINTS}
          routeData={ROUTE_DATA}
          lang="en"
        />
      </LanguageProvider>,
    );

    // Before clicking "Create public link", savedRoute does not exist yet
    expect(screen.queryByText(/No active hired rides yet/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Create public link/i }));

    // savedRoute resolves while rides request is still in-flight
    await waitFor(() => {
      expect(screen.getByText('COX-2026-AB12')).toBeTruthy();
    });
    expect(screen.getByText(/Checking your active rides/i)).toBeTruthy();
    expect(screen.queryByText(/No active hired rides yet/i)).toBeNull();

    // Once rides finish loading empty, empty-state text appears
    await act(async () => {
      ridesDeferred.resolve([]);
    });

    await waitFor(() => {
      expect(screen.getByText(/No active hired rides yet/i)).toBeTruthy();
    });
  });

  it('surfaces a visible clipboard copy error when navigator.clipboard.writeText rejects', async () => {
    vi.mocked(createSharedTourRoute).mockResolvedValue(SHARED_ROUTE);
    vi.mocked(listMyRideJobs).mockResolvedValue([]);
    const writeText = vi.fn().mockRejectedValue(new Error('Clipboard blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(
      <LanguageProvider initial="en">
        <ShareRouteSheet
          open
          onClose={vi.fn()}
          origin={ORIGIN_POINT}
          destination={DESTINATION_POINT}
          checkpoints={CHECKPOINTS}
          routeData={ROUTE_DATA}
          lang="en"
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Create public link/i }));

    const copyBtn = await screen.findByRole('button', { name: /^Copy$/i });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('alert').textContent).toMatch(/Could not copy link/i);
    });
  });

  it('renders full Bangla strings when lang is bn', async () => {
    vi.mocked(createSharedTourRoute).mockResolvedValue(SHARED_ROUTE);
    vi.mocked(listMyRideJobs).mockResolvedValue([]);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
    });

    render(
      <LanguageProvider initial="bn">
        <ShareRouteSheet
          open
          onClose={vi.fn()}
          origin={ORIGIN_POINT}
          destination={DESTINATION_POINT}
          checkpoints={CHECKPOINTS}
          routeData={ROUTE_DATA}
          lang="bn"
        />
      </LanguageProvider>,
    );

    expect(screen.getByText('ভাড়া করা গাড়ির সাথে রুট শেয়ার করুন')).toBeTruthy();
    expect(screen.getByText(/লাবণী সৈকত → ইনানী সৈকত/)).toBeTruthy();
    expect(screen.getByText(/১টি বিরতি: হিমছড়ি ঝর্ণা/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'প্রকাশ্য লিংক তৈরি করুন' }));

    await waitFor(() => {
      expect(screen.getByText('চলমান ভাড়া করা রাইডে যুক্ত করুন')).toBeTruthy();
      expect(screen.getByText('এই অ্যাকাউন্টে এখনো কোনো সক্রিয় ভাড়া করা রাইড নেই।')).toBeTruthy();
      expect(screen.getByText('Google Maps-এ খুলুন')).toBeTruthy();
      expect(screen.getByText('ড্রাইভার ভিউ খুলুন')).toBeTruthy();
    });

    const copyBtn = screen.getByRole('button', { name: 'কপি করুন' });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/লিংক কপি করা যায়নি/);
    });
  });
});

describe('SharedRouteView', () => {
  it('uses bg-primary (never bg-info) for checkpoint badges and groups metadata inside the header card', () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <SharedRouteView route={SHARED_ROUTE} />
      </LanguageProvider>,
    );

    // Checkpoint badge uses bg-primary, never bg-info
    const checkpointBadge = screen.getByText('1');
    expect(checkpointBadge.className).toContain('bg-primary');
    expect(container.innerHTML).not.toContain('bg-info');

    // Header card groups title, expires, attribution, and delete action together
    const headerCard = screen.getByTestId('shared-route-header-card');
    expect(headerCard.contains(screen.getByRole('heading', { level: 1 }))).toBe(true);
    expect(headerCard.contains(screen.getByText(/Public link · expires:/i))).toBe(true);
    expect(headerCard.contains(screen.getByText('© OpenStreetMap contributors'))).toBe(true);
    expect(headerCard.contains(screen.getByTestId('delete-shared-route-btn'))).toBe(true);
  });

  it('renders full Bangla strings including localized distance and duration when lang is bn', () => {
    render(
      <LanguageProvider initial="bn">
        <SharedRouteView route={SHARED_ROUTE} />
      </LanguageProvider>,
    );

    expect(screen.getByRole('link', { name: /ট্যুর প্ল্যানারে ফিরুন/ })).toBeTruthy();
    expect(screen.getByText('শেয়ার করা ড্রাইভার ও ট্যুর রুট')).toBeTruthy();
    expect(screen.getByText(/২৪\.৫ কিমি/)).toBeTruthy();
    expect(screen.getByText(/৪৩ মিনিট/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /প্ল্যানারে কপি করুন/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Google Maps-এ খুলুন/ })).toBeTruthy();
    expect(screen.getByText(/প্রকাশ্য লিংক · মুছে যাবে:/)).toBeTruthy();
    expect(screen.getByText(/নির্ধারিত বিরতিসমূহ \(৩\)/)).toBeTruthy();
    expect(screen.getByText('লাবণী সৈকত')).toBeTruthy();
    expect(screen.getByText('হিমছড়ি ঝর্ণা')).toBeTruthy();
    expect(screen.getByText('ইনানী সৈকত')).toBeTruthy();
    expect(screen.getByText('শুরু পিকআপ পয়েন্ট')).toBeTruthy();
    expect(screen.getByText('চূড়ান্ত গন্তব্য')).toBeTruthy();
  });

  it('copies the shared route to PlannerSessionState via savePlannerSession and navigates to /plan', () => {
    render(
      <LanguageProvider initial="en">
        <SharedRouteView route={SHARED_ROUTE} />
      </LanguageProvider>,
    );

    const copyToPlannerBtn = screen.getByRole('button', { name: /Copy to my planner/i });
    fireEvent.click(copyToPlannerBtn);

    const raw = window.sessionStorage.getItem(PLANNER_SESSION_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const restored = loadPlannerSession();
    expect(restored).not.toBeNull();
    expect(restored?.origin?.name).toBe('Laboni Beach');
    expect(restored?.destination?.name).toBe('Inani Beach');
    expect(restored?.checkpoints).toHaveLength(1);
    expect(restored?.checkpoints[0]?.id).toBe('cp-himchari');
    expect(restored?.activeRegion).toBe('coxs-bazar');

    expect(routerMocks.push).toHaveBeenCalledWith('/plan');
  });
});

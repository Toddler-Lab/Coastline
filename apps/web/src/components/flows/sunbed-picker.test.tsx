import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BeachPointDetail, BeachPointSummary } from '@coastline/api-contracts';
import { SunbedPicker } from './sunbed-picker';

const pushMock = vi.fn();
const replaceMock = vi.fn();
const saveDraftMock = vi.fn((_draft: unknown) => 'draft-123');
const toastPushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
}));

vi.mock('swr', () => ({
  default: (key: string) => ({
    data: key.includes('/beach-points/LAB') ? LAB_DETAIL : KOL_DETAIL,
    error: undefined,
    isLoading: false,
    mutate: vi.fn(),
  }),
}));

vi.mock('@/components/map/map-canvas', () => ({
  default: () => <div data-testid="map-canvas" />,
}));

vi.mock('@/components/patterns/session', () => ({
  useSession: () => ({ user: { id: 'u1', role: 'TOURIST', name: 'Rafiq' } }),
}));

vi.mock('@/components/patterns/language', () => ({
  useLanguage: () => ({ lang: 'en', setLang: vi.fn() }),
}));

vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ push: toastPushMock }),
}));

vi.mock('@/lib/checkout', () => ({
  saveDraft: (draft: unknown) => saveDraftMock(draft),
}));

const FUTURE_SLOT = '2099-01-01T04:00:00.000Z';

const POINTS: BeachPointSummary[] = [
  {
    id: 'bp-kol',
    code: 'KOL',
    name: 'Kolatoli Beach',
    description: 'Calm southern shoreline',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'kolatoli',
    latitude: 21.41,
    longitude: 91.98,
    openHour: 7,
    closeHour: 19,
    defaultHourlyPriceMinor: 20000,
    currency: 'BDT',
    totalBeds: 12,
    freeBeds: 8,
    isActive: true,
    sortOrder: 1,
    referenceSlotLabel: '10:00 AM',
    imageUrl: null,
    imageAlt: null,
    imageCredit: null,
  },
  {
    id: 'bp-lab',
    code: 'LAB',
    name: 'Laboni Beach',
    description: 'Central iconic beach',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'laboni',
    latitude: 21.43,
    longitude: 91.97,
    openHour: 7,
    closeHour: 19,
    defaultHourlyPriceMinor: 25000,
    currency: 'BDT',
    totalBeds: 10,
    freeBeds: 6,
    isActive: true,
    sortOrder: 2,
    referenceSlotLabel: '10:00 AM',
    imageUrl: null,
    imageAlt: null,
    imageCredit: null,
  },
];

const KOL_DETAIL: BeachPointDetail = {
  ...POINTS[0],
  date: '2099-01-01',
  slots: [{ startsAt: FUTURE_SLOT, hour: 10, label: '10:00' }],
  sunbeds: [
    {
      id: 'bed-1',
      code: 'K-01',
      seq: 1,
      hourlyPriceMinor: 20000,
      currency: 'BDT',
      status: 'AVAILABLE',
      bookedSlots: [],
      mineSlots: [],
      freeSlots: 1,
    },
    {
      id: 'bed-booked',
      code: 'K-02',
      seq: 2,
      hourlyPriceMinor: 20000,
      currency: 'BDT',
      status: 'AVAILABLE',
      bookedSlots: [FUTURE_SLOT],
      mineSlots: [],
      freeSlots: 0,
    },
  ],
};

const LAB_DETAIL: BeachPointDetail = {
  ...POINTS[1],
  date: '2099-01-01',
  slots: [{ startsAt: FUTURE_SLOT, hour: 10, label: '10:00' }],
  sunbeds: [
    {
      id: 'bed-2',
      code: 'L-01',
      seq: 1,
      hourlyPriceMinor: 25000,
      currency: 'BDT',
      status: 'AVAILABLE',
      bookedSlots: [],
      mineSlots: [],
      freeSlots: 1,
    },
  ],
};

describe('SunbedPicker', () => {
  beforeEach(() => {
    pushMock.mockReset();
    replaceMock.mockReset();
    saveDraftMock.mockClear();
    toastPushMock.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('syncs scenic chairs with the bed list, blocks occupied chairs and changes the beach photo', () => {
    render(
      <SunbedPicker
        points={POINTS}
        code="KOL"
        initialDate="2099-01-01"
        today="2099-01-01"
        destination={{ slug: 'coxs-bazar', name: "Cox's Bazar" }}
        routeMode="destination"
      />,
    );
    const scene = screen.getByRole('region', { name: 'Interactive beach preview' });
    expect(scene.querySelector('img')?.getAttribute('src')).toBe('/media/sunbeds/kol.webp');
    expect(
      within(scene).getByRole('button', { name: 'K-02 · Booked' }).hasAttribute('disabled'),
    ).toBe(false);
    fireEvent.click(within(scene).getByRole('button', { name: 'K-02 · Booked' }));
    expect(
      within(screen.getByRole('dialog'))
        .getByRole('button', { name: 'Unavailable for this time' })
        .hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Close chair details' }));

    fireEvent.click(within(scene).getByRole('button', { name: 'K-01 · Free' }));
    const popup = screen.getByRole('dialog', { name: 'K-01' });
    expect(within(popup).getByText('Hourly rate')).toBeTruthy();
    expect((screen.getByRole('checkbox', { name: /K-01/ }) as HTMLInputElement).checked).toBe(
      false,
    );
    fireEvent.click(within(popup).getByRole('button', { name: 'Select this lounger' }));
    expect((screen.getByRole('checkbox', { name: /K-01/ }) as HTMLInputElement).checked).toBe(true);
    expect(
      within(scene).getByRole('button', { name: 'K-01 · Selected' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('checkbox', { name: /K-01/ }));
    expect(
      within(scene).getByRole('button', { name: 'K-01 · Free' }).getAttribute('aria-pressed'),
    ).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: /Laboni/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(scene.querySelector('img')?.getAttribute('src')).toBe('/media/sunbeds/lab.webp');
    expect(within(scene).queryByRole('button', { name: /K-01/ })).toBeNull();
    expect(within(scene).getByRole('button', { name: 'L-01 · Free' })).toBeTruthy();
  });

  it('keeps beach switching and checkout backHref inside /d/[destination]/sunbeds in destination mode', () => {
    render(
      <SunbedPicker
        points={POINTS}
        code="KOL"
        initialDate="2099-01-01"
        today="2099-01-01"
        destination={{ slug: 'coxs-bazar', name: "Cox's Bazar", accent: '#0e7490' }}
        routeMode="destination"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Laboni/i }));
    expect(replaceMock).toHaveBeenCalledWith('/d/coxs-bazar/sunbeds?point=lab&date=2099-01-01', {
      scroll: false,
    });
    expect(pushMock).not.toHaveBeenCalled();

    const bedCheckbox = screen.getByRole('checkbox', { name: /L-01/i });
    fireEvent.click(bedCheckbox);
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Reserve/i }));

    expect(saveDraftMock).toHaveBeenCalledWith(
      expect.objectContaining({
        backHref: '/d/coxs-bazar/sunbeds?point=lab&date=2099-01-01',
      }),
    );
    // The method is chosen at checkout; POST /checkout refuses one in the request.
    const [draft] = saveDraftMock.mock.calls[0] as [{ request: { body: object } }];
    expect(draft.request.body).not.toHaveProperty('paymentMethod');
    expect(pushMock).toHaveBeenCalledWith('/checkout/draft-123');
  });

  it('navigates between spot sunbeds routes in spot mode without leaving /d/...', () => {
    render(
      <SunbedPicker
        points={POINTS}
        code="KOL"
        initialDate="2099-01-01"
        today="2099-01-01"
        destination={{ slug: 'coxs-bazar', name: "Cox's Bazar" }}
        spot={{ slug: 'kolatoli', name: 'Kolatoli Beach' }}
        routeMode="spot"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Laboni/i }));
    expect(pushMock).toHaveBeenCalledWith('/d/coxs-bazar/s/laboni/sunbeds?date=2099-01-01');
  });
});

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

vi.mock('@/components/sunbeds/sunbed-3d-canvas', () => ({
  default: ({
    beds,
    onToggleBed,
  }: {
    beds: Array<{ id: string; code: string }>;
    onToggleBed: (id: string) => void;
  }) => (
    <div data-testid="sunbed-3d-canvas">
      {beds[0] ? (
        <button type="button" onClick={() => onToggleBed(beds[0].id)}>
          3D Bed {beds[0].code}
        </button>
      ) : null}
    </div>
  ),
}));

vi.mock('@/components/patterns/session', () => ({
  useSession: () => ({ user: { id: 'u1', role: 'TOURIST', name: 'Rafiq' } }),
  useAuthPrompt: () => ({ requireAuth: () => true }),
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

  it('switches spots inside the one sunbed picker at /d/[d]/sunbeds?spot= (design.md §6.1)', () => {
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
    expect(pushMock).toHaveBeenCalledWith('/d/coxs-bazar/sunbeds?spot=laboni&date=2099-01-01');
  });

  it('selects a bed when clicked in the 3D beach viewport and enables Confirm & Reserve', () => {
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

    const reserveBtn = screen.getByRole('button', { name: /Confirm & Reserve/i }) as HTMLButtonElement;
    expect(reserveBtn.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /3D Bed K-01/i }));
    expect(reserveBtn.disabled).toBe(false);
  });
});

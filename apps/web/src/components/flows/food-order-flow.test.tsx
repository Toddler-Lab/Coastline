import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type {
  DeliverableBedDto,
  DeliverableTableDto,
  DiningVenueDetail,
  OrderDto,
} from '@coastline/api-contracts';
import { LanguageProvider } from '@/components/patterns/language';
import { FoodOrderFlow } from './food-order-flow';

const clientApiMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/components/patterns/session', () => ({
  useSession: () => ({
    user: { id: 'tourist-1', role: 'TOURIST', name: 'Nusrat Jahan', email: 'nusrat@coastline.demo' },
  }),
  useAuthPrompt: () => ({ requireAuth: vi.fn() }),
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    clientApi: (...args: unknown[]) => clientApiMock(...args),
  };
});

const VENUE: DiningVenueDetail = {
  id: 'venue-kol',
  code: 'KOL-KITKOT',
  name: 'Kolatoli Kitkot Stall',
  nameBn: null,
  kind: 'BEACH_STALL',
  description: null,
  imageUrl: null,
  cuisineTags: [],
  beachPointCode: 'KOL',
  beachPointName: 'Kolatoli Beach',
  reservationsEnabled: false,
  deliveryEnabled: true,
  openHour: 8,
  closeHour: 18,
  priceFromMinor: 12000,
  currency: 'BDT',
  destinationSlug: 'coxs-bazar',
  spotSlug: 'kolatoli',
  address: null,
  contactPhone: null,
  reservationDepositMinor: 0,
  menu: [
    {
      id: 'cat-1',
      name: 'Drinks',
      nameBn: null,
      sortOrder: 1,
      items: [
        {
          id: 'item-1',
          categoryId: 'cat-1',
          name: 'Fresh Coconut',
          nameBn: null,
          description: 'Chilled green coconut',
          priceMinor: 12000,
          currency: 'BDT',
          isAvailable: true,
          imageUrl: null,
        },
      ],
    },
  ],
};

describe('FoodOrderFlow', () => {
  beforeEach(() => {
    clientApiMock.mockReset();
  });

  it('shows active deliverable beds at the venue beach point and enables Choose food', async () => {
    const bed: DeliverableBedDto = {
      orderItemId: 'oi-1',
      sunbedCode: 'KOL-011',
      beachPointCode: 'KOL',
      beachPointName: 'Kolatoli Beach',
      startAt: '2026-12-12T08:00:00.000Z',
      endAt: '2026-12-12T09:00:00.000Z',
      status: 'CHECKED_IN',
    };
    clientApiMock.mockResolvedValueOnce([bed]);

    render(
      <LanguageProvider initial="en">
        <FoodOrderFlow venue={VENUE} backHref="/l/dining-kol-kitkot" />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Sunbed KOL-011')).toBeTruthy();
    });
    const nextBtn = screen.getByRole('button', { name: /Choose food/i }) as HTMLButtonElement;
    expect(nextBtn.disabled).toBe(false);
  });

  it('explains when the tourist has an upcoming confirmed sunbed slot at this beach', async () => {
    const futureStart = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
    const upcomingOrder: Partial<OrderDto> = {
      id: 'ord-1',
      publicRef: 'SEED-003',
      status: 'CONFIRMED',
      items: [
        {
          id: 'oi-future',
          sunbedId: 'sb-5',
          sunbedCode: 'KOL-005',
          beachPointCode: 'KOL',
          beachPointName: 'Kolatoli Beach',
          startAt: futureStart,
          endAt: futureEnd,
          unitPriceMinor: 15000,
          totalMinor: 15000,
          status: 'RESERVED',
          phase: 'UPCOMING',
          checkedInAt: null,
        },
      ],
    };

    clientApiMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([upcomingOrder]);

    render(
      <LanguageProvider initial="en">
        <FoodOrderFlow venue={VENUE} backHref="/l/dining-kol-kitkot" />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Your sunbed slot has not started yet')).toBeTruthy();
    });
    expect(screen.getByText(/KOL-005/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /View in Trips/i }).getAttribute('href')).toBe('/trips');
  });

  it('explains when the tourist has an active sunbed at a different beach point', async () => {
    const otherBed: DeliverableBedDto = {
      orderItemId: 'oi-lab',
      sunbedCode: 'LAB-001',
      beachPointCode: 'LAB',
      beachPointName: 'Laboni Beach',
      startAt: '2026-12-12T06:00:00.000Z',
      endAt: '2026-12-12T10:00:00.000Z',
      status: 'CHECKED_IN',
    };

    clientApiMock
      .mockResolvedValueOnce([otherBed])
      .mockResolvedValueOnce([]);

    render(
      <LanguageProvider initial="en">
        <FoodOrderFlow venue={VENUE} backHref="/l/dining-kol-kitkot" />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Your active sunbed is at another beach')).toBeTruthy();
    });
    expect(screen.getByText(/LAB-001/)).toBeTruthy();
    expect(screen.getByText(/Laboni Beach/)).toBeTruthy();
  });

  it('lists booked tables for a reservable venue and pre-selects initialReservationId', async () => {
    const tableVenue: DiningVenueDetail = {
      ...VENUE,
      id: 'venue-sug',
      code: 'SUG-SEAFOOD',
      name: 'Sugandha Seafood Grill',
      reservationsEnabled: true,
      deliveryEnabled: false,
      beachPointCode: null,
      beachPointName: null,
    };
    const bookedTable: DeliverableTableDto = {
      reservationId: 'res-99',
      publicRef: 'RS-20261212-AB12',
      venueId: 'venue-sug',
      venueCode: 'SUG-SEAFOOD',
      venueName: 'Sugandha Seafood Grill',
      tableCode: 'T-04',
      partySize: 4,
      startAt: '2026-12-12T08:00:00.000Z',
      endAt: '2026-12-12T10:00:00.000Z',
      status: 'CONFIRMED',
    };

    clientApiMock.mockResolvedValueOnce([bookedTable]);

    render(
      <LanguageProvider initial="en">
        <FoodOrderFlow
          venue={tableVenue}
          backHref="/l/dining-sug-seafood"
          initialReservationId="res-99"
        />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Table T-04')).toBeTruthy();
    });
    const nextBtn = screen.getByRole('button', { name: /Choose food/i }) as HTMLButtonElement;
    expect(nextBtn.disabled).toBe(false);
    expect(screen.getByRole('link', { name: /Reserve a new table/i }).getAttribute('href')).toBe(
      '/l/dining-sug-seafood/book?mode=table',
    );
  });

  it('hides Reserve a new table on sunbed-only venues', async () => {
    const bed: DeliverableBedDto = {
      orderItemId: 'oi-1',
      sunbedCode: 'KOL-011',
      beachPointCode: 'KOL',
      beachPointName: 'Kolatoli Beach',
      startAt: '2026-12-12T08:00:00.000Z',
      endAt: '2026-12-12T09:00:00.000Z',
      status: 'CHECKED_IN',
    };
    clientApiMock.mockResolvedValueOnce([bed]);

    render(
      <LanguageProvider initial="en">
        <FoodOrderFlow venue={VENUE} backHref="/l/dining-kol-kitkot" />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Sunbed KOL-011')).toBeTruthy();
    });
    expect(screen.queryByRole('link', { name: /Reserve a new table/i })).toBeNull();
  });
});

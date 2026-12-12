import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiningVenueDetail, TableAvailabilityDto } from '@coastline/api-contracts';
import { TableFlow } from './table-flow';

const pushMock = vi.fn();
const saveDraftMock = vi.fn((_draft: unknown) => 'draft-table-1');

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

const FUTURE_SLOT = '2099-01-01T12:00:00.000Z';

const AVAILABILITY: TableAvailabilityDto = {
  venueCode: 'SUG-SEAFOOD',
  date: '2099-01-01',
  openHour: 11,
  closeHour: 22,
  currency: 'BDT',
  depositMinor: 10000,
  tables: [
    {
      id: 't1',
      code: 'T1',
      seats: 2,
      slots: [{ startsAt: FUTURE_SLOT, hour: 18, label: '6:00 PM', available: true }],
    },
    {
      id: 't2',
      code: 'T2',
      seats: 4,
      slots: [{ startsAt: FUTURE_SLOT, hour: 18, label: '6:00 PM', available: true }],
    },
    {
      id: 't3',
      code: 'T3',
      seats: 6,
      slots: [{ startsAt: FUTURE_SLOT, hour: 18, label: '6:00 PM', available: false }],
    },
  ],
};

vi.mock('@/lib/api', () => ({
  ApiError: class extends Error {},
  clientApi: vi.fn(async () => AVAILABILITY),
}));

vi.mock('@/lib/checkout', () => ({
  saveDraft: (draft: unknown) => saveDraftMock(draft),
}));

vi.mock('@/components/patterns/session', () => ({
  useSession: () => ({ user: { id: 'u1', role: 'TOURIST', name: 'Rafiq' } }),
  useAuthPrompt: () => ({ requireAuth: () => true }),
}));

vi.mock('@/components/patterns/language', () => ({
  useLanguage: () => ({ lang: 'en', setLang: vi.fn(), t: (en: string) => en }),
}));

vi.mock('@/components/dining/dining-3d-canvas', () => ({
  default: ({
    tables,
    onSelectTable,
  }: {
    tables: Array<{ id: string; code: string; seats: number; state: string }>;
    onSelectTable: (id: string) => void;
  }) => (
    <div data-testid="dining-3d-canvas">
      {tables.map((t) => (
        <button
          key={t.id}
          type="button"
          data-state={t.state}
          onClick={() => onSelectTable(t.id)}
        >
          3D {t.code} ({t.seats}) [{t.state}]
        </button>
      ))}
    </div>
  ),
}));

const VENUE: DiningVenueDetail = {
  id: 'v1',
  code: 'SUG-SEAFOOD',
  name: 'Sugandha Seafood Kitchen',
  nameBn: null,
  kind: 'SEAFOOD_KITCHEN',
  description: 'Open beachfront kitchen',
  address: 'Sugandha Point Road',
  contactPhone: '+8801800000000',
  imageUrl: null,
  cuisineTags: ['Seafood'],
  beachPointCode: 'SUG',
  beachPointName: 'Sugandha Beach',
  openHour: 11,
  closeHour: 22,
  reservationsEnabled: true,
  deliveryEnabled: true,
  priceFromMinor: 10000,
  reservationDepositMinor: 10000,
  currency: 'BDT',
  destinationSlug: 'coxs-bazar',
  spotSlug: 'sugandha-beach',
  menu: [],
};

describe('TableFlow 3D workspace', () => {
  beforeEach(() => {
    pushMock.mockReset();
    saveDraftMock.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('auto-selects best fitting table and lets visitor switch via 3D canvas before checkout', async () => {
    render(<TableFlow venue={VENUE} today="2099-01-01" backHref="/l/dining-sug-seafood" />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /3D T1 \(2\) \[selected\]/i })).toBeTruthy();
    });

    // Switch to T2 (4 seats) via 3D canvas
    fireEvent.click(screen.getByRole('button', { name: /3D T2 \(4\) \[free\]/i }));
    expect(screen.getByRole('button', { name: /3D T2 \(4\) \[selected\]/i })).toBeTruthy();

    const continueBtn = screen.getByRole('button', { name: /Continue/i }) as HTMLButtonElement;
    expect(continueBtn.disabled).toBe(false);
    fireEvent.click(continueBtn);

    expect(saveDraftMock).toHaveBeenCalledWith(
      expect.objectContaining({
        subtitle: 'Table T2 · seats 4',
        request: expect.objectContaining({
          kind: 'table',
          body: expect.objectContaining({ tableId: 't2', partySize: 2, hours: 1 }),
        }),
      }),
    );
    expect(pushMock).toHaveBeenCalledWith('/checkout/draft-table-1');
  });

  it('marks smaller tables too-small and re-selects fitting table when party size increases', async () => {
    render(<TableFlow venue={VENUE} today="2099-01-01" backHref="/l/dining-sug-seafood" />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /3D T1 \(2\) \[selected\]/i })).toBeTruthy();
    });

    const moreGuests = screen.getByRole('button', { name: /More guests/i });
    fireEvent.click(moreGuests); // 3 guests

    expect(screen.getByRole('button', { name: /3D T1 \(2\) \[too-small\]/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /3D T2 \(4\) \[selected\]/i })).toBeTruthy();
  });

  it('allows switching tables from the accessible Table Grid List and groups by seats', async () => {
    render(<TableFlow venue={VENUE} today="2099-01-01" backHref="/l/dining-sug-seafood" />);

    await waitFor(() => {
      expect(screen.getByRole('radio', { name: /T2/i })).toBeTruthy();
    });

    expect(screen.getByText('2 seats')).toBeTruthy();
    expect(screen.getByText('4 seats')).toBeTruthy();
    expect(screen.getByText('6 seats')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: /T2/i }));
    expect(screen.getByRole('button', { name: /3D T2 \(4\) \[selected\]/i })).toBeTruthy();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { DiningAdminVenueDto } from '@coastline/api-contracts';
import { ToastProvider } from '@/components/ui/toast';
import { MenuEditor } from './venue-editor';
import { TripCard } from '@/components/patterns/trip-card';

const clientApiMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    clientApi: (...args: unknown[]) => clientApiMock(...args),
  };
});

const VENUE: DiningAdminVenueDto = {
  id: 'v1',
  code: 'SUG-SEAFOOD',
  name: 'Sugandha Seafood',
  nameBn: null,
  kind: 'SEAFOOD_KITCHEN',
  description: null,
  imageUrl: null,
  cuisineTags: [],
  beachPointCode: 'SUG',
  beachPointName: 'Sugandha Beach',
  openHour: 9,
  closeHour: 22,
  reservationsEnabled: true,
  deliveryEnabled: true,
  priceFromMinor: 25000,
  currency: 'BDT',
  destinationSlug: 'coxs-bazar',
  spotSlug: 'sugandha',
  address: null,
  contactPhone: null,
  reservationDepositMinor: 10000,
  isActive: true,
  sortOrder: 1,
  menu: [
    {
      id: 'cat-1',
      name: 'Mains',
      nameBn: null,
      sortOrder: 1,
      items: [
        {
          id: 'item-1',
          categoryId: 'cat-1',
          name: 'Grilled Rupchanda',
          nameBn: null,
          description: null,
          priceMinor: 45000,
          currency: 'BDT',
          isAvailable: true,
          imageUrl: null,
          sortOrder: 1,
        },
      ],
    },
  ],
};

describe('MenuEditor', () => {
  beforeEach(() => {
    clientApiMock.mockReset();
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute('open');
    };
  });

  it('allows owner/admin to add a category, add an item, and remove an item', async () => {
    render(
      <ToastProvider>
        <MenuEditor venue={VENUE} canEditPrices />
      </ToastProvider>,
    );

    // Add category
    clientApiMock.mockResolvedValueOnce({
      id: 'cat-2',
      name: 'Drinks',
      nameBn: null,
      sortOrder: 0,
      items: [],
    });
    fireEvent.click(screen.getByRole('button', { name: /Add category/i }));
    fireEvent.change(screen.getByLabelText('Category name'), { target: { value: 'Drinks' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Add category' }).pop()!);
    await waitFor(() => expect(screen.getByText('Drinks')).toBeTruthy());

    // Add item
    clientApiMock.mockResolvedValueOnce({
      id: 'item-2',
      categoryId: 'cat-1',
      name: 'Lime Juice',
      nameBn: null,
      description: null,
      priceMinor: 8000,
      currency: 'BDT',
      isAvailable: true,
      imageUrl: null,
      sortOrder: 0,
    });
    fireEvent.click(screen.getByRole('button', { name: /Add item/i }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Lime Juice' } });
    fireEvent.change(screen.getByLabelText('Price (Tk)'), { target: { value: '80' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Add item' }).pop()!);
    await waitFor(() => expect(screen.getByText('Lime Juice')).toBeTruthy());

    // Remove item
    clientApiMock.mockResolvedValueOnce({ id: 'item-1', archived: true });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Grilled Rupchanda' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove item' }));
    await waitFor(() => expect(screen.queryByText('Grilled Rupchanda')).toBeNull());
  });

  it('hides Add category, Add item, Edit, and Remove controls for STAFF', () => {
    render(
      <ToastProvider>
        <MenuEditor venue={VENUE} canEditPrices={false} />
      </ToastProvider>,
    );
    expect(screen.queryByRole('button', { name: /Add category/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Add item/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit /i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Remove /i })).toBeNull();
  });
});

describe('TripCard deposit display', () => {
  it('shows No deposit instead of a dash when amountMinor is 0', () => {
    render(
      <TripCard
        trip={{
          ref: 'RS-20261212-1111',
          service: 'food',
          title: 'Poushee Restaurant',
          subtitle: 'Table T-01 · 2 guests',
          dateKey: '2026-12-12',
          startAt: '2026-12-12T12:00:00.000Z',
          timeLabel: '6:00 PM – 8:00 PM',
          phase: 'UPCOMING',
          status: { label: 'Upcoming', tone: 'info' },
          amountMinor: 0,
          currency: 'BDT',
          live: false,
        }}
        lang="en"
      />,
    );
    expect(screen.getByText('No deposit')).toBeTruthy();
  });
});

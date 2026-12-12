import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  DiningVenueSummary,
  HotelSummaryDto,
  SpotSummaryDto,
} from '@coastline/api-contracts';
import { HotelCard, SpotCard, VenueCard } from './listing-cards';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

afterEach(cleanup);

const HOTEL: HotelSummaryDto = {
  id: 'h1',
  slug: 'sayeman-beach-resort',
  name: 'Sayeman Beach Resort',
  starRating: 5,
  distanceMeters: 50,
  latitude: 21.417,
  longitude: 91.981,
  featuredImage: '/media/places/coxs_kolatoli.webp',
  minPriceMinor: 950000,
  availableRoomsCount: 10,
  isFeatured: true,
  spotSlug: 'kolatoli',
} as unknown as HotelSummaryDto;

const VENUE: DiningVenueSummary = {
  id: 'v1',
  code: 'MERMAID',
  name: 'Mermaid Cafe',
  kind: 'RESTAURANT',
  beachPointName: 'Kolatoli',
  spotSlug: 'kolatoli',
  openHour: 9,
  closeHour: 23,
  deliveryEnabled: true,
  reservationsEnabled: true,
  cuisineTags: ['Seafood'],
  priceFromMinor: 45000,
  imageUrl: '/media/places/coxs_inani.webp',
} as unknown as DiningVenueSummary;

const SPOT = {
  id: 's1',
  slug: 'kolatoli',
  name: 'Kolatoli Beach',
  nameBn: 'কলাতলী সৈকত',
  kind: 'BEACH',
  latitude: 21.417,
  longitude: 91.981,
  openHours: { open: 6, close: 22 },
  services: { stay: 4, food: 3, sunbeds: 1 },
  description: 'Lively beach stretch',
} as unknown as SpotSummaryDto;

describe('HotelCard', () => {
  it('omits the Stay type badge by default and renders title, rating, and price', () => {
    render(<HotelCard hotel={HOTEL} spotName="Kolatoli Beach" lang="en" />);
    expect(screen.queryByText('Stay')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Sayeman Beach Resort' })).toBeTruthy();
    expect(screen.getByLabelText('5-star hotel')).toBeTruthy();
    expect(screen.getByText(/9,500/)).toBeTruthy();
  });

  it('renders the Stay type badge when showTypeBadge is true', () => {
    render(<HotelCard hotel={HOTEL} spotName="Kolatoli Beach" lang="en" showTypeBadge />);
    expect(screen.getByText('Stay')).toBeTruthy();
  });
});

describe('VenueCard', () => {
  it('omits the Food type badge by default and renders it when showTypeBadge is true', () => {
    const { rerender } = render(<VenueCard venue={VENUE} lang="en" />);
    expect(screen.queryByText('Food')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Mermaid Cafe' })).toBeTruthy();

    rerender(<VenueCard venue={VENUE} lang="en" showTypeBadge />);
    expect(screen.getByText('Food')).toBeTruthy();
  });
});

describe('SpotCard', () => {
  it('omits the spot-kind overlay badge by default and renders it when showTypeBadge is true', () => {
    const { rerender } = render(
      <SpotCard spot={SPOT} destination={{ slug: 'coxs-bazar', name: "Cox's Bazar" }} lang="en" />,
    );
    expect(screen.queryByTestId('spot-type-badge')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Kolatoli Beach' })).toBeTruthy();

    rerender(
      <SpotCard
        spot={SPOT}
        destination={{ slug: 'coxs-bazar', name: "Cox's Bazar" }}
        lang="en"
        showTypeBadge
      />,
    );
    expect(screen.getByTestId('spot-type-badge')).toBeTruthy();
  });
});

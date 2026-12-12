import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { DestinationDetailDto, ListingSummaryDto } from '@coastline/api-contracts';
import { DestinationsSection } from './destinations-section';
import { DestinationSpotHub } from './destination-spot-hub';
import { ServiceListView } from '@/components/patterns/service-list';
import { listingSummaryToActivityItem } from '@/lib/activities-data';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/d/new-region/things-to-do',
}));
vi.mock('@/components/map/discovery-map', () => ({
  DiscoveryMap: ({ items }: { items: { title: string }[] }) => (
    <div data-testid="pins">{items.map((i) => i.title).join(', ')}</div>
  ),
}));
const destination: DestinationDetailDto = {
  slug: 'new-region',
  name: 'New region',
  nameBn: 'নতুন অঞ্চল',
  tagline: 'An API destination',
  accent: 'FOREST',
  latitude: 24,
  longitude: 91,
  mapZoom: 12,
  spotCount: 1,
  services: { stay: 0, food: 0, sunbeds: 0 },
  topAlert: null,
  description: null,
  content: { about: null, bestTime: null, gettingThere: null },
  emergencyContacts: [],
  alerts: [],
  spots: [
    {
      slug: 'new-spot',
      name: 'New spot',
      nameBn: null,
      kind: 'FOREST',
      description: 'API description',
      latitude: 24,
      longitude: 91,
      openHours: null,
      entryInfo: null,
      beachPointCode: null,
      services: { stay: 0, food: 0, sunbeds: 0 },
    },
  ],
};
const listing: ListingSummaryDto = {
  id: 'a',
  publicId: 'ACT-a',
  slug: 'new-tour',
  type: 'TOUR',
  bookingMode: 'TIME_SLOT',
  title: 'API tour',
  titleBn: null,
  summary: 'Live tour',
  destinationSlug: destination.slug,
  destinationName: destination.name,
  spotSlug: 'new-spot',
  spotName: 'New spot',
  providerName: 'Provider',
  fromPriceMinor: 500,
  currency: 'BDT',
  ratingAvg: 0,
  ratingCount: 0,
  featuredImage: null,
  attributes: {},
};
describe('API-driven discovery', () => {
  it('gives any API destination a photo card with its tagline (WP-47 card rail)', () => {
    render(<DestinationsSection destinations={[destination]} />);
    fireEvent.click(screen.getByRole('button', { name: 'List' }));
    const card = screen.getByRole('link', { name: /New region/ });
    expect(card.getAttribute('href')).toBe('/d/new-region');
    expect(card.textContent).toContain('An API destination');
  });
  it('does not invent destinations during an outage', () => {
    const { container } = render(<DestinationsSection destinations={[]} />);
    expect(container.querySelector('a[href^="/d/"]')).toBeNull();
  });
  it('uses only API spots and maps their real coordinates', () => {
    render(
      <DestinationSpotHub
        destination={destination}
        selectedSpotIdx={0}
        onSelectSpot={vi.fn()}
        onJumpToListings={vi.fn()}
        lang="en"
      />,
    );
    expect(screen.getByText('API description')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Map' }));
    expect(screen.getByTestId('pins').textContent).toBe('New spot');
  });
  it('maps only filtered offerings and never restores a removed offer from fixtures', () => {
    render(
      <ServiceListView
        destination={destination}
        spot={null}
        service="things-to-do"
        inventory={{
          spots: [],
          hotels: [],
          venues: [],
          offerings: [
            listing,
            { ...listing, id: 'b', slug: 'outside', title: 'Outside', spotSlug: 'elsewhere' },
          ],
        }}
        params={{ view: 'map', spot: 'new-spot' }}
        offline={false}
      />,
    );
    expect(screen.getByTestId('pins').textContent).toContain('API tour');
    expect(screen.queryByText('Outside')).toBeNull();
  });
  it('preserves zero review aggregates and API prices for a familiar seed slug', () => {
    const item = listingSummaryToActivityItem({
      ...listing,
      slug: 'inani-coral-beach-boat',
      ratingAvg: 0,
      ratingCount: 0,
    });
    expect(item.rating).toBe(0);
    expect(item.reviewsCount).toBe(0);
    expect(item.priceMinor).toBe(500);
    expect(item.slots).toEqual([]);
  });
});

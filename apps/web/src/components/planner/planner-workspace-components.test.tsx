import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TourCheckpointDto, TourStopCandidateDto } from '@coastline/api-contracts';
import { LanguageProvider } from '@/components/patterns/language';
import { PlannerAlongRouteList } from './planner-along-route-list';
import { PlannerPlaceCard } from './planner-place-card';
import { PlannerRouteTimeline } from './planner-route-timeline';
import { PlannerSearchCombobox } from './planner-search-combobox';
import type { RealMapPlace } from './tour-planner-map-inner';

const coastlinePlace: RealMapPlace = {
  id: 'place-mermaid',
  name: 'Mermaid Beach Resort',
  nameBn: 'মারমেইড বিচ রিসোর্ট',
  category: 'TOURIST_SPOT',
  subtitle: "Cox's Bazar",
  latitude: 21.3512,
  longitude: 92.0123,
  sourceName: 'Coastline',
  href: '/stays/mermaid-beach-resort',
  bookHref: '/stays/mermaid-beach-resort?unit=villa',
  listingPublicId: 'pub-mermaid-1',
  imageUrl: 'https://cdn.example.com/mermaid.jpg',
  fromPriceMinor: 850000,
  currency: 'BDT',
  ratingAvg: 4.8,
  ratingCount: 42,
  listingType: 'STAY',
};

const bareCoastlinePlace: RealMapPlace = {
  id: 'place-bare',
  name: 'Coral Point Cafe',
  nameBn: 'কোরাল পয়েন্ট ক্যাফে',
  category: 'FOOD',
  subtitle: 'Marine Drive',
  latitude: 21.41,
  longitude: 91.98,
  sourceName: 'Coastline',
  href: '/dining/coral-point',
  listingPublicId: 'pub-coral-1',
  imageUrl: null,
  fromPriceMinor: null,
  currency: null,
  ratingAvg: null,
  ratingCount: null,
  bookHref: null,
  listingType: 'DINING',
};

const osmPlace: RealMapPlace = {
  id: 'osm-himchari',
  name: 'Himchari Waterfall',
  nameBn: 'হিমছড়ি ঝর্ণা',
  category: 'NATURE',
  subtitle: 'Marine Drive, Ramu',
  latitude: 21.3531,
  longitude: 92.0255,
  sourceName: 'OpenStreetMap',
  href: null,
  listingPublicId: null,
};

const sampleCheckpoint: TourCheckpointDto = {
  id: 'cp-1',
  name: 'Inani Beach',
  nameBn: 'ইনানী সৈকত',
  category: 'NATURE',
  kind: 'COASTLINE_LISTING',
  latitude: 21.2245,
  longitude: 92.0491,
  sourceName: 'Coastline',
  attribution: 'Listed on Coastline',
  listingPublicId: 'pub-inani-1',
};

const sampleCandidates: TourStopCandidateDto[] = [
  {
    candidateId: 'cand-1',
    name: 'Shugandha Seafood Grill',
    nameBn: 'সুগন্ধা সিফুড গ্রিল',
    category: 'FOOD',
    kind: 'COASTLINE_LISTING',
    latitude: 21.425,
    longitude: 91.979,
    description: 'Fresh grilled catch near beach.',
    distanceFromRouteMeters: 350,
    routeProgress: 0.25,
    source: {
      name: 'Coastline',
      ref: 'pub-shugandha',
      url: '/dining/shugandha-grill',
      attribution: 'Listed on Coastline',
      retrievedAt: '2026-12-01T00:00:00.000Z',
    },
    freshness: 'RECENT',
    listingPublicId: 'pub-shugandha',
  },
  {
    candidateId: 'cand-2',
    name: 'Kolatoli Viewpoint',
    nameBn: 'কলাতলী ভিউপয়েন্ট',
    category: 'NATURE',
    kind: 'GENERAL_PLACE',
    latitude: 21.418,
    longitude: 91.981,
    description: null,
    distanceFromRouteMeters: 1200,
    routeProgress: 0.6,
    source: {
      name: 'OpenStreetMap',
      ref: 'node/123',
      url: null,
      attribution: '© OpenStreetMap contributors',
      retrievedAt: '2026-12-01T00:00:00.000Z',
    },
    freshness: 'RECENT',
    listingPublicId: null,
  },
];

describe('PlannerSearchCombobox', () => {
  it('supports ARIA combobox attributes and ArrowDown/Enter/Escape keyboard navigation', () => {
    const onSelectPlace = vi.fn();
    const onQueryChange = vi.fn();

    render(
      <LanguageProvider initial="en">
        <PlannerSearchCombobox
          query="beach"
          onQueryChange={onQueryChange}
          results={[coastlinePlace, osmPlace]}
          searching={false}
          onSelectPlace={onSelectPlace}
        />
      </LanguageProvider>,
    );

    const input = screen.getByRole('combobox');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    const listbox = screen.getByRole('listbox');
    expect(input.getAttribute('aria-controls')).toBe(listbox.id);

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(2);

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(options[0]?.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(options[1]?.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(options[0]?.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelectPlace).toHaveBeenCalledTimes(1);
    expect(onSelectPlace).toHaveBeenCalledWith(coastlinePlace);

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('renders localized empty state when query >= 2 chars and no results match', () => {
    render(
      <LanguageProvider initial="en">
        <PlannerSearchCombobox
          query="zzzz"
          onQueryChange={vi.fn()}
          results={[]}
          searching={false}
          onSelectPlace={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(
      screen.getByText('No matching places found — try a nearby town or click the map'),
    ).toBeTruthy();
  });
});

describe('PlannerPlaceCard', () => {
  it('renders On Coastline badge, Book link with ?from=plan, price, rating, and omits raw lat/lng', () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <PlannerPlaceCard
          place={coastlinePlace}
          hasOrigin={false}
          hasDestination={false}
          checkpointCount={0}
          alreadyInRoute={false}
          onSetOrigin={vi.fn()}
          onSetDestination={vi.fn()}
          onAddCheckpoint={vi.fn()}
          onClose={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText('On Coastline')).toBeTruthy();
    expect(screen.queryByText(/Verified/i)).toBeNull();
    expect(container.textContent).not.toContain('21.3512');
    expect(container.textContent).not.toContain('92.0123');
    expect(screen.getByText('4.8')).toBeTruthy();
    expect(screen.getByText('(42)')).toBeTruthy();
    expect(screen.getByAltText('Mermaid Beach Resort')).toBeTruthy();

    const bookLink = screen.getByRole('link', { name: 'Book' });
    expect(bookLink.getAttribute('href')).toBe('/stays/mermaid-beach-resort?unit=villa&from=plan');
    expect(screen.getByRole('button', { name: 'Set as Start (A)' })).toBeTruthy();
  });

  it('omits missing price, rating, and image cleanly for null fields without ৳0, 0.0 ★, or broken img', () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <PlannerPlaceCard
          place={bareCoastlinePlace}
          hasOrigin
          hasDestination={false}
          checkpointCount={0}
          alreadyInRoute={false}
          onSetOrigin={vi.fn()}
          onSetDestination={vi.fn()}
          onAddCheckpoint={vi.fn()}
          onClose={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).not.toContain('৳0');
    expect(container.textContent).not.toContain('0.0');
    expect(screen.getByRole('button', { name: 'Set as End (B)' })).toBeTruthy();
  });

  it('does not render Book link for non-bookable public Spots or OSM places even when href is set', () => {
    const publicSpot: RealMapPlace = {
      id: 'spot-laboni',
      name: 'Laboni Beach',
      category: 'TOURIST_SPOT',
      kind: 'GENERAL_PLACE',
      subtitle: 'BEACH · Coxs Bazar',
      latitude: 21.4285,
      longitude: 91.9705,
      sourceName: 'Coastline',
      href: '/d/coxs-bazar/s/laboni-beach',
      bookHref: null,
      listingPublicId: null,
      listingType: 'SPOT',
    };

    render(
      <LanguageProvider initial="en">
        <PlannerPlaceCard
          place={publicSpot}
          hasOrigin={false}
          hasDestination={false}
          checkpointCount={0}
          alreadyInRoute={false}
          onSetOrigin={vi.fn()}
          onSetDestination={vi.fn()}
          onAddCheckpoint={vi.fn()}
          onClose={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.queryByRole('link', { name: 'Book' })).toBeNull();
  });

  it('disables Add stop at maxCheckpoints and shows Already in route when alreadyInRoute is true', () => {
    const { rerender } = render(
      <LanguageProvider initial="en">
        <PlannerPlaceCard
          place={osmPlace}
          hasOrigin
          hasDestination
          checkpointCount={10}
          maxCheckpoints={10}
          alreadyInRoute={false}
          onSetOrigin={vi.fn()}
          onSetDestination={vi.fn()}
          onAddCheckpoint={vi.fn()}
          onClose={vi.fn()}
        />
      </LanguageProvider>,
    );

    const addBtn = screen.getByRole('button', { name: 'Add stop' }) as HTMLButtonElement;
    expect(addBtn.disabled).toBe(true);
    expect(screen.getByText('Maximum 10 stops reached')).toBeTruthy();

    rerender(
      <LanguageProvider initial="en">
        <PlannerPlaceCard
          place={osmPlace}
          hasOrigin
          hasDestination
          checkpointCount={1}
          maxCheckpoints={10}
          alreadyInRoute
          onSetOrigin={vi.fn()}
          onSetDestination={vi.fn()}
          onAddCheckpoint={vi.fn()}
          onClose={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText('Already in route')).toBeTruthy();
  });
});

describe('PlannerRouteTimeline', () => {
  it('renders A, checkpoints, B, Book links, Swap/Clear/Undo, and Share with Hired Ride footer', () => {
    const onUndoClear = vi.fn();
    const onSwapEndpoints = vi.fn();
    const onClearRoute = vi.fn();
    const onOpenShare = vi.fn();

    render(
      <LanguageProvider initial="en">
        <PlannerRouteTimeline
          origin={coastlinePlace}
          checkpoints={[{ ...sampleCheckpoint, bookHref: '/l/inani-beach/book' }]}
          destination={osmPlace}
          distanceMeters={18500}
          durationSeconds={2700}
          computingRoute={false}
          routeError={null}
          limitations={[]}
          clearedUndoAvailable
          onUndoClear={onUndoClear}
          onSwapEndpoints={onSwapEndpoints}
          onClearRoute={onClearRoute}
          onRemoveOrigin={vi.fn()}
          onRemoveDestination={vi.fn()}
          onMoveCheckpoint={vi.fn()}
          onRemoveCheckpoint={vi.fn()}
          onHoverStop={vi.fn()}
          onRetryRoute={vi.fn()}
          onOpenShare={onOpenShare}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText('Mermaid Beach Resort')).toBeTruthy();
    expect(screen.getByText('Inani Beach')).toBeTruthy();
    expect(screen.getByText('Himchari Waterfall')).toBeTruthy();
    expect(screen.getByText('18.5 km')).toBeTruthy();
    expect(screen.getByText('45 min')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndoClear).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Swap start and end' }));
    expect(onSwapEndpoints).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Clear route' }));
    expect(onClearRoute).toHaveBeenCalledTimes(1);

    const shareBtn = screen.getByRole('button', {
      name: 'Share with Hired Ride',
    }) as HTMLButtonElement;
    expect(shareBtn.disabled).toBe(false);
    fireEvent.click(shareBtn);
    expect(onOpenShare).toHaveBeenCalledTimes(1);

    const bookLinks = screen.getAllByRole('link', { name: 'Book' });
    expect(bookLinks.length).toBeGreaterThanOrEqual(2);
    expect(bookLinks[0]?.getAttribute('href')).toContain('from=plan');
  });

  it('disables Share with Hired Ride with helper text when origin or destination is missing', () => {
    render(
      <LanguageProvider initial="en">
        <PlannerRouteTimeline
          origin={coastlinePlace}
          checkpoints={[]}
          destination={null}
          distanceMeters={null}
          durationSeconds={null}
          computingRoute={false}
          routeError={null}
          limitations={[]}
          clearedUndoAvailable={false}
          onUndoClear={vi.fn()}
          onSwapEndpoints={vi.fn()}
          onClearRoute={vi.fn()}
          onRemoveOrigin={vi.fn()}
          onRemoveDestination={vi.fn()}
          onMoveCheckpoint={vi.fn()}
          onRemoveCheckpoint={vi.fn()}
          onHoverStop={vi.fn()}
          onRetryRoute={vi.fn()}
          onOpenShare={vi.fn()}
        />
      </LanguageProvider>,
    );

    const shareBtn = screen.getByRole('button', {
      name: 'Share with Hired Ride',
    }) as HTMLButtonElement;
    expect(shareBtn.disabled).toBe(true);
    expect(
      screen.getByText('Select both a Start (A) and End (B) to share with a hired ride.'),
    ).toBeTruthy();
  });

  it('links checkpoint Book button to checkpoint bookHref and never falls back to /listings/<id>', () => {
    render(
      <LanguageProvider initial="en">
        <PlannerRouteTimeline
          origin={null}
          checkpoints={[
            {
              ...sampleCheckpoint,
              id: 'cp-with-book',
              name: 'Sayeman Beach Resort',
              bookHref: '/l/hotel-sayeman-beach-resort/book',
            } as TourCheckpointDto & { bookHref?: string | null },
            sampleCheckpoint,
          ]}
          destination={null}
          distanceMeters={null}
          durationSeconds={null}
          computingRoute={false}
          routeError={null}
          limitations={[]}
          clearedUndoAvailable={false}
          onUndoClear={vi.fn()}
          onSwapEndpoints={vi.fn()}
          onClearRoute={vi.fn()}
          onRemoveOrigin={vi.fn()}
          onRemoveDestination={vi.fn()}
          onMoveCheckpoint={vi.fn()}
          onRemoveCheckpoint={vi.fn()}
          onHoverStop={vi.fn()}
          onRetryRoute={vi.fn()}
          onOpenShare={vi.fn()}
        />
      </LanguageProvider>,
    );

    const bookLinks = screen.getAllByRole('link', { name: 'Book' });
    expect(bookLinks).toHaveLength(1);
    expect(bookLinks[0]?.getAttribute('href')).toBe('/l/hotel-sayeman-beach-resort/book?from=plan');
  });
});

describe('PlannerAlongRouteList', () => {
  it('uses semantic button rows, separate Book link with ?from=plan, deduplicated On Coastline chip, and filter chips', () => {
    const onFilterChange = vi.fn();
    const onSelectCandidate = vi.fn();
    const onAddCandidate = vi.fn();

    render(
      <LanguageProvider initial="en">
        <PlannerAlongRouteList
          candidates={sampleCandidates}
          filter="ALL"
          onFilterChange={onFilterChange}
          alreadyAddedIds={new Set(['cand-2'])}
          checkpointCount={1}
          onSelectCandidate={onSelectCandidate}
          onAddCandidate={onAddCandidate}
          onHoverStop={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText('2 places')).toBeTruthy();
    expect(screen.getAllByText('On Coastline')).toHaveLength(1);
    expect(screen.getByText('350 m')).toBeTruthy();
    expect(screen.getByText('1.2 km')).toBeTruthy();

    const bookLink = screen.getByRole('link', { name: 'Book' });
    expect(bookLink.getAttribute('href')).toBe('/dining/shugandha-grill?from=plan');

    fireEvent.click(screen.getByRole('button', { name: 'Food & Cafes' }));
    expect(onFilterChange).toHaveBeenCalledWith('FOOD');

    fireEvent.click(screen.getByRole('button', { name: /^Shugandha Seafood Grill/i }));
    expect(onSelectCandidate).toHaveBeenCalledWith(sampleCandidates[0]);

    const addButtons = screen.getAllByRole('button', { name: /Add Shugandha Seafood Grill/i });
    fireEvent.click(addButtons[0]!);
    expect(onAddCandidate).toHaveBeenCalledWith(sampleCandidates[0]);
  });

  it('renders Bangla labels, units, and Coastline badge when lang is bn', () => {
    render(
      <LanguageProvider initial="bn">
        <PlannerAlongRouteList
          candidates={sampleCandidates}
          filter="ALL"
          onFilterChange={vi.fn()}
          alreadyAddedIds={new Set()}
          checkpointCount={0}
          onSelectCandidate={vi.fn()}
          onAddCandidate={vi.fn()}
          onHoverStop={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText('সুগন্ধা সিফুড গ্রিল')).toBeTruthy();
    expect(screen.getByText('কোস্টলাইনে তালিকাভুক্ত')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'বুক করুন' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'সব জায়গা' })).toBeTruthy();
  });
});

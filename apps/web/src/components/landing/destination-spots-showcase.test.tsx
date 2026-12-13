import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { DestinationDetailDto, SpotSummaryDto } from '@coastline/api-contracts';
import { DestinationSpotsShowcase } from './destination-spots-showcase';

let mockLite = false;

vi.mock('@/lib/use-motion', () => ({
  useLite: () => mockLite,
  useReducedMotion: () => false,
}));

vi.mock('@/components/map/discovery-map', () => ({
  DiscoveryMap: ({ items, label }: { items: { id: string }[]; label: string }) => (
    <div data-testid="discovery-map" data-count={String(items.length)} data-label={label} />
  ),
}));

vi.mock('@/components/ui/progress-line', () => ({
  NavLink: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => {
    const clean = { ...rest };
    delete clean.pendingStyle;
    delete clean.veil;
    return (
      <a href={href} {...clean}>
        {children}
      </a>
    );
  },
  useNavigate: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

const makeSpot = (
  slug: string,
  name: string,
  nameBn: string | null,
  lat: number,
  lng: number,
  extra: Partial<SpotSummaryDto> = {},
): SpotSummaryDto => ({
  slug,
  name,
  nameBn,
  kind: 'BEACH',
  description: `${name} scenic shoreline`,
  latitude: lat,
  longitude: lng,
  openHours: null,
  entryInfo: 'Free entry',
  beachPointCode: null,
  services: { stay: 0, food: 0, sunbeds: 0 },
  ...extra,
});

function makeDestination(spots: SpotSummaryDto[]): DestinationDetailDto {
  return {
    slug: 'coxs-bazar',
    name: "Cox's Bazar",
    nameBn: 'কক্সবাজার',
    tagline: 'Longest natural sea beach',
    accent: 'SEA',
    latitude: 21.4272,
    longitude: 92.0058,
    mapZoom: 11,
    spotCount: spots.length,
    services: { stay: 0, food: 0, sunbeds: 0 },
    topAlert: null,
    description: null,
    content: {},
    spots,
    emergencyContacts: [],
    alerts: [],
  } as unknown as DestinationDetailDto;
}

const THREE_SPOTS = [
  makeSpot('laboni-beach', 'Laboni Beach', 'লাবণী সৈকত', 21.4285, 91.9701),
  makeSpot('inani-beach', 'Inani Beach', 'ইনানী সৈকত', 21.2194, 92.0493),
  makeSpot('himchari', 'Himchari', 'হিমছড়ি', 21.3532, 92.0254, { kind: 'WATERFALL' }),
];

const SIX_SPOTS = [
  ...THREE_SPOTS,
  makeSpot('kolatoli', 'Kolatoli Beach', 'কলাতলী সৈকত', 21.414, 91.981),
  makeSpot('marine-drive', 'Marine Drive', 'মেরিন ড্রাইভ', 21.31, 92.03),
  makeSpot('teknaf', 'Teknaf Beach', 'টেকনাফ সৈকত', 20.86, 92.29),
];

afterEach(() => {
  mockLite = false;
  vi.restoreAllMocks();
});

describe('DestinationSpotsShowcase', () => {
  it('renders photo cards by default without mounting the map', () => {
    render(<DestinationSpotsShowcase destination={makeDestination(THREE_SPOTS)} lang="en" />);

    expect(screen.getByRole('heading', { name: "Spots in Cox's Bazar" })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Spots' });
    const links = within(list).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/d/coxs-bazar/s/laboni-beach',
      '/d/coxs-bazar/s/inani-beach',
      '/d/coxs-bazar/s/himchari',
    ]);
    for (const link of links) {
      expect(link.getAttribute('data-place-card')).toBe('spot');
    }
    expect(within(links[0]!).getByText('Free entry')).toBeTruthy();
    expect(within(links[0]!).getByText('Spot guide')).toBeTruthy();
    expect(screen.queryByTestId('discovery-map')).toBeNull();
  });

  it('renders Bangla heading, secondary names, and omits duplicate secondary name when nameBn is null', () => {
    const spots = [
      makeSpot('laboni-beach', 'Laboni Beach', null, 21.4285, 91.9701),
      makeSpot('inani-beach', 'Inani Beach', 'ইনানী সৈকত', 21.2194, 92.0493),
      makeSpot('himchari', 'Himchari', 'Himchari', 21.3532, 92.0254),
    ];
    render(<DestinationSpotsShowcase destination={makeDestination(spots)} lang="bn" />);

    expect(screen.getByRole('heading', { name: 'কক্সবাজার-এ স্পটসমূহ' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'কার্ড' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ম্যাপ' })).toBeTruthy();

    const list = screen.getByRole('list', { name: 'স্পটসমূহ' });
    const links = within(list).getAllByRole('link');
    expect(within(links[0]!).getAllByText('Laboni Beach')).toHaveLength(1);
    expect(within(links[2]!).getAllByText('Himchari')).toHaveLength(1);
  });

  it('switches between Cards and Map views on demand', () => {
    render(<DestinationSpotsShowcase destination={makeDestination(SIX_SPOTS)} lang="en" />);

    fireEvent.click(screen.getByRole('button', { name: 'Map' }));
    const map = screen.getByTestId('discovery-map');
    expect(map.getAttribute('data-count')).toBe('6');
    expect(map.getAttribute('data-label')).toBe("Cox's Bazar");
    expect(screen.queryByRole('list', { name: 'Spots' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Cards' }));
    expect(screen.getByRole('list', { name: 'Spots' })).toBeTruthy();
    expect(screen.queryByTestId('discovery-map')).toBeNull();
  });

  it('caps overview cards at 5 and links to /d/[slug]/spots when more than 5 spots exist', () => {
    render(<DestinationSpotsShowcase destination={makeDestination(SIX_SPOTS)} lang="en" />);

    const list = screen.getByRole('list', { name: 'Spots' });
    expect(within(list).getAllByRole('link')).toHaveLength(5);
    const allLink = screen.getByRole('link', { name: 'All 6 spots' });
    expect(allLink.getAttribute('href')).toBe('/d/coxs-bazar/spots');
  });

  it('handles 0, 1, and 2 spots cleanly', () => {
    const { rerender } = render(
      <DestinationSpotsShowcase destination={makeDestination([])} lang="en" />,
    );
    expect(screen.getByText('No spots listed yet')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'View' })).toBeNull();

    rerender(
      <DestinationSpotsShowcase destination={makeDestination([THREE_SPOTS[0]!])} lang="en" />,
    );
    expect(within(screen.getByRole('list', { name: 'Spots' })).getAllByRole('link')).toHaveLength(
      1,
    );

    rerender(
      <DestinationSpotsShowcase
        destination={makeDestination(THREE_SPOTS.slice(0, 2))}
        lang="en"
      />,
    );
    expect(within(screen.getByRole('list', { name: 'Spots' })).getAllByRole('link')).toHaveLength(
      2,
    );
    expect(screen.queryByRole('link', { name: /All \d+ spots/ })).toBeNull();
  });

  it('hides the Map toggle in lite mode and renders only photo cards', () => {
    mockLite = true;
    render(<DestinationSpotsShowcase destination={makeDestination(THREE_SPOTS)} lang="en" />);

    expect(screen.queryByRole('button', { name: 'Map' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cards' })).toBeNull();
    expect(screen.getByRole('list', { name: 'Spots' })).toBeTruthy();
    expect(screen.queryByTestId('discovery-map')).toBeNull();
  });
});

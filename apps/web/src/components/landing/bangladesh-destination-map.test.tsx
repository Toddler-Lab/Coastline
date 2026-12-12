import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { BangladeshDestinationMap } from './bangladesh-destination-map';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
}));

const LIVE_DESTINATIONS: DestinationSummaryDto[] = [
  {
    slug: 'coxs-bazar',
    name: "Cox's Bazar",
    nameBn: 'কক্সবাজার',
    tagline: 'Sea, sand and the Marine Drive',
    accent: 'SEA',
    latitude: 21.385,
    longitude: 91.995,
    mapZoom: 13,
    spotCount: 6,
    services: { stay: 3, food: 3, sunbeds: 6 },
    topAlert: null,
  },
  {
    slug: 'sylhet',
    name: 'Sylhet',
    nameBn: 'সিলেট',
    tagline: 'Tea gardens, swamp forest and clear hill rivers',
    accent: 'FOREST',
    latitude: 25.05,
    longitude: 91.93,
    mapZoom: 11,
    spotCount: 3,
    services: { stay: 1, food: 0, sunbeds: 0 },
    topAlert: null,
  },
  {
    slug: 'sundarbans',
    name: 'Sundarbans',
    nameBn: 'সুন্দরবন',
    tagline: 'Mangrove creeks and river cruises',
    accent: 'FOREST',
    latitude: 22.05,
    longitude: 89.55,
    mapZoom: 11,
    spotCount: 2,
    services: { stay: 1, food: 1, sunbeds: 0 },
    topAlert: null,
  },
];

describe('BangladeshDestinationMap', () => {
  beforeEach(() => {
    pushMock.mockReset();
  });

  it('renders filled district controls without 404 links or v2 classes', () => {
    const { container } = render(
      <BangladeshDestinationMap destinations={LIVE_DESTINATIONS} lang="en" />,
    );

    expect(container.querySelector('[class*="dl-"], [class*="glass-"]')).toBeNull();
    expect(
      screen.getByRole('group', { name: 'Tourist destinations map of Bangladesh' }),
    ).toBeTruthy();

    const map = screen.getByRole('group', { name: 'Tourist destinations map of Bangladesh' });
    const sundarbans = within(map).getByRole('link', { name: 'Explore Sundarbans' });
    const coxsBazar = within(map).getByRole('button', { name: "Preview Cox's Bazar" });
    const kuakata = within(map).getByRole('button', { name: 'Preview Kuakata' });
    expect(sundarbans.querySelector('path.fill-primary')).not.toBeNull();
    expect(coxsBazar.querySelector('path.fill-primary-press')).not.toBeNull();
    expect(kuakata.querySelector('path')?.classList.contains('fill-primary-soft/75')).toBe(true);
    expect(map.querySelector('circle')).toBeNull();

    // Curated-only destinations never render /d/... links
    expect(container.querySelector('a[href="/d/kuakata"]')).toBeNull();
    expect(screen.getByRole('button', { name: /Preview Kuakata/i })).toBeTruthy();
  });

  it('updates the floating glass tooltip and side preview card on hover', () => {
    const { container } = render(
      <BangladeshDestinationMap destinations={LIVE_DESTINATIONS} lang="en" />,
    );

    const kuakataBtn = screen.getByRole('button', { name: /Preview Kuakata/i });
    fireEvent.mouseEnter(kuakataBtn);

    const tooltip = container.querySelector('.glass[data-map-tooltip]');
    expect(tooltip?.textContent).toContain('Kuakata');
    expect(tooltip?.textContent).toContain('Coming soon');

    const preview = screen.getByTestId('map-destination-preview');
    expect(within(preview).getByText('Kuakata')).toBeTruthy();
    expect(within(preview).getByText('Coming soon to Coastline')).toBeTruthy();
  });

  it('filters by Bookable now, division pills, and search, with Reset filters on empty match', () => {
    const { container } = render(
      <BangladeshDestinationMap destinations={LIVE_DESTINATIONS} lang="en" />,
    );

    // Filter to Bookable now
    fireEvent.click(screen.getByRole('button', { name: /Bookable now/i }));
    expect(container.querySelector('a[href="/d/sundarbans"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Preview Kuakata/i })).toBeNull();

    // Filter by Sylhet division
    fireEvent.click(screen.getByRole('button', { name: 'Sylhet' }));
    expect(container.querySelector('a[href="/d/sylhet"]')).not.toBeNull();
    expect(container.querySelector('a[href="/d/sundarbans"]')).toBeNull();

    // Search with no results shows empty state + Reset filters
    const search = screen.getByLabelText('Search destinations');
    fireEvent.change(search, { target: { value: 'zzzz-no-match' } });
    expect(screen.getByText(/No destinations match/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByRole('button', { name: /Preview Kuakata/i })).toBeTruthy();
  });

  it('previews a live district on touch tap without navigating away, while desktop click navigates', () => {
    const { container } = render(
      <BangladeshDestinationMap destinations={LIVE_DESTINATIONS} lang="en" />,
    );

    const sundarbansDistrict = container.querySelector('svg a[href="/d/sundarbans"]')!;
    fireEvent.touchStart(sundarbansDistrict);
    fireEvent.click(sundarbansDistrict);
    expect(pushMock).not.toHaveBeenCalled();

    const preview = screen.getByTestId('map-destination-preview');
    expect(within(preview).getByRole('link', { name: /Explore Sundarbans/i })).toBeTruthy();

    // Desktop mouse click navigates
    fireEvent.pointerDown(sundarbansDistrict, { pointerType: 'mouse' });
    fireEvent.click(sundarbansDistrict);
    expect(pushMock).toHaveBeenCalledWith('/d/sundarbans');
  });

  it('lets a visitor choose and search for destinations that share a district', () => {
    render(<BangladeshDestinationMap destinations={LIVE_DESTINATIONS} lang="en" />);
    const map = within(
      screen.getByRole('group', { name: 'Tourist destinations map of Bangladesh' }),
    );
    fireEvent.keyDown(map.getByRole('button', { name: 'Preview Sylhet' }), { key: 'Enter' });
    const choices = screen.getByRole('group', { name: 'Destinations in this district' });
    fireEvent.click(within(choices).getByRole('button', { name: 'Jaflong & Bichanakandi' }));
    expect(
      within(screen.getByTestId('map-destination-preview')).getByText('Jaflong & Bichanakandi'),
    ).toBeTruthy();
    expect(pushMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Search destinations'), {
      target: { value: 'Jaflong' },
    });
    expect(map.getByRole('button', { name: 'Preview Jaflong & Bichanakandi' })).toBeTruthy();
    expect(map.queryByRole('button', { name: 'Preview Sylhet' })).toBeNull();
  });

  it('renders Bangla labels and names when lang is bn', () => {
    render(<BangladeshDestinationMap destinations={LIVE_DESTINATIONS} lang="bn" />);
    expect(screen.getByRole('group', { name: 'বাংলাদেশের পর্যটন গন্তব্যের ম্যাপ' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /এখনই বুক করা যাবে/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /কুয়াকাটা দেখুন/ })).toBeTruthy();
  });
});

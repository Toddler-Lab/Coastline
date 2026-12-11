import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { DestinationCard, PlaceCard } from './place-card';
import { setPendingMorph, usePendingMorph } from '@/lib/morph';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

afterEach(() => setPendingMorph(null));

const SYLHET = {
  slug: 'sylhet',
  name: 'Sylhet',
  nameBn: 'সিলেট',
  tagline: 'Tea gardens and hill rivers',
  accent: 'FOREST',
  latitude: 25.05,
  longitude: 91.93,
  mapZoom: 11,
  spotCount: 3,
  services: {},
  topAlert: null,
} as unknown as DestinationSummaryDto;

function Pending() {
  const pending = usePendingMorph();
  return <output data-testid="pending">{pending ? JSON.stringify(pending) : ''}</output>;
}

describe('DestinationCard', () => {
  it('links to the destination with both names and the tagline', () => {
    render(<DestinationCard destination={SYLHET} lang="en" />);
    const link = screen.getByRole('link', { name: /Sylhet/ });
    expect(link.getAttribute('href')).toBe('/d/sylhet');
    expect(link.textContent).toContain('সিলেট');
    expect(link.textContent).toContain('Tea gardens');
  });

  it('leads with the Bangla name in Bangla', () => {
    render(<DestinationCard destination={SYLHET} lang="bn" />);
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('সিলেট');
  });

  it('records its photo for the hub skeleton when pressed, so the photo morphs into the hero', () => {
    render(
      <>
        <DestinationCard destination={SYLHET} lang="en" />
        <Pending />
      </>,
    );
    const link = screen.getByRole('link', { name: /Sylhet/ });
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    expect(JSON.parse(screen.getByTestId('pending').textContent!)).toMatchObject({
      from: '/',
      name: 'destination-photo-sylhet',
      photo: '/media/places/bd_cinematic_poster.webp',
      href: '/d/sylhet',
    });
  });
});

describe('PlaceCard', () => {
  it('names spot photos for the spot hero morph', () => {
    render(
      <>
        <PlaceCard
          kind="spot"
          slug="nilgiri"
          href="/d/bandarban/s/nilgiri"
          photo="/n.webp"
          title="Nilgiri"
          size="compact"
        />
        <Pending />
      </>,
    );
    const link = screen.getByRole('link', { name: /Nilgiri/ });
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    expect(screen.getByTestId('pending').textContent).toContain('spot-photo-nilgiri');
    expect(link.getAttribute('data-place-card')).toBe('spot');
  });
});

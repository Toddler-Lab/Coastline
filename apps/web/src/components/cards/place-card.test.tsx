import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { DestinationCard, PlaceCard } from './place-card';
import { setPendingMorph, usePendingMorph } from '@/lib/morph';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh: vi.fn(), prefetch: vi.fn() }),
}));

afterEach(() => {
  setPendingMorph(null);
  push.mockReset();
  delete (document as { startViewTransition?: unknown }).startViewTransition;
});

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
    // Stop jsdom's own navigation after React has handled the click.
    window.addEventListener('click', (e) => e.preventDefault(), { once: true });
    fireEvent.click(link);
    expect(JSON.parse(screen.getByTestId('pending').textContent!)).toMatchObject({
      from: '/',
      name: 'destination-photo-sylhet',
      photo: '/media/places/sylhet_ratargul_boats.webp',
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
    // Stop jsdom's own navigation after React has handled the click.
    window.addEventListener('click', (e) => e.preventDefault(), { once: true });
    fireEvent.click(link);
    expect(screen.getByTestId('pending').textContent).toContain('spot-photo-nilgiri');
    expect(link.getAttribute('data-place-card')).toBe('spot');
  });
});

describe('PlaceCard flight', () => {
  function card() {
    render(<DestinationCard destination={SYLHET} lang="en" />);
    return screen.getByRole('link', { name: /Sylhet/ });
  }

  it('commits a hero-sized copy of its photo, then navigates', async () => {
    (document as { startViewTransition?: unknown }).startViewTransition = vi.fn();
    const link = card();
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    await act(async () => {
      link.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    const flight = document.body.querySelector('[data-morph-flight="destination-photo-sylhet"]');
    expect(flight).not.toBeNull();
    expect(flight?.getAttribute('aria-hidden')).toBe('true');
    expect(link.getAttribute('aria-busy')).toBe('true');
    expect(push).toHaveBeenCalledWith('/d/sylhet');
  });

  it('leaves a modified click to the browser (open in a new tab)', () => {
    (document as { startViewTransition?: unknown }).startViewTransition = vi.fn();
    const link = card();
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    link.dispatchEvent(event);
    expect(document.body.querySelector('[data-morph-flight]')).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('navigates plainly where view transitions are unsupported', () => {
    const link = card();
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    // Stop jsdom's own navigation after React has handled the click.
    window.addEventListener('click', (e) => e.preventDefault(), { once: true });
    link.dispatchEvent(event);
    expect(document.body.querySelector('[data-morph-flight]')).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});

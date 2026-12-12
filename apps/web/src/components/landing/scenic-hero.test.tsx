import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { DroneLandingView } from './explore-landing-view';
import { LanguageProvider } from '@/components/patterns/language';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const SEEDED_DESTINATIONS: DestinationSummaryDto[] = [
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
    services: { stay: 0, food: 0, sunbeds: 0 },
    topAlert: null,
  },
  {
    slug: 'rangamati',
    name: 'Rangamati',
    nameBn: 'রাঙামাটি',
    tagline: 'Hills around the wide waters of Kaptai Lake',
    accent: 'LAKE',
    latitude: 22.65,
    longitude: 92.2,
    mapZoom: 11,
    spotCount: 3,
    services: { stay: 0, food: 0, sunbeds: 0 },
    topAlert: null,
  },
];

describe('DroneLandingView', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: '',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  it('renders the cropped drone video hero without the 3D map, ambient audio or a Lite/HD toggle', () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={SEEDED_DESTINATIONS}
          destination={null}
          searchIndex={[]}
          inventory={null}
        />
      </LanguageProvider>,
    );

    expect(container.querySelector('#hero [data-cropped-video]')).not.toBeNull();
    expect(container.querySelector('#hero video')?.getAttribute('src')).toBe(
      '/media/video/bd_cinematic.mp4',
    );
    expect(container.querySelector('#hero [data-scene-state], .maplibregl-canvas')).toBeNull();
    expect(container.querySelector('[data-hero-preview]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pause video' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /ambient/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Lite mode|High-Res/i })).toBeNull();
    expect(screen.getByRole('search')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Explore/ })).toBeTruthy();
  });

  it('falls back to the cropped poster under reduced motion', () => {
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true,
      media: '',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const { container } = render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={SEEDED_DESTINATIONS}
          destination={null}
          searchIndex={[]}
          inventory={null}
        />
      </LanguageProvider>,
    );
    expect(container.querySelector('#hero video')).toBeNull();
    const poster = container.querySelector(
      '#hero img[src="/media/places/bd_cinematic_poster.webp"]',
    );
    expect(poster).not.toBeNull();
    // Phones get a 1280 px rendition of the 4K frame (design.md §12 srcset).
    expect(poster!.getAttribute('srcset')).toContain(
      '/media/places/bd_cinematic_poster-1280.webp 1280w',
    );
    expect(poster!.getAttribute('srcset')).toContain(
      '/media/places/bd_cinematic_poster-1920.webp 1920w',
    );
  });

  it('omits links to unseeded destinations', () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={SEEDED_DESTINATIONS}
          destination={null}
          searchIndex={[]}
          inventory={null}
        />
      </LanguageProvider>,
    );

    expect(container.querySelector('a[href="/d/bandarban"]')).toBeNull();
    expect(container.querySelector('a[href="/d/sundarbans"]')).toBeNull();
    expect(container.querySelector('a[href="/d/coxs-bazar"]')).not.toBeNull();
  });

  it('shows destinations and services on light token panels, not v2 glass', () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={SEEDED_DESTINATIONS}
          destination={null}
          searchIndex={[]}
          inventory={null}
        />
      </LanguageProvider>,
    );
    expect(container.querySelector('[class*="dl-"], [class*="glass-"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Preview Sylhet' }));
    const preview = within(screen.getByTestId('map-destination-preview'));
    expect(preview.getByRole('link', { name: 'Explore Sylhet' }).getAttribute('href')).toBe(
      '/d/sylhet',
    );
    expect(container.querySelector('a[href="/plan"]')).not.toBeNull();
  });

  it('service chips open a destination picker whose links lead to that service list', () => {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute('open');
    };
    render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={SEEDED_DESTINATIONS}
          destination={null}
          searchIndex={[]}
          inventory={null}
        />
      </LanguageProvider>,
    );
    const services = screen.getByRole('region', { name: 'What do you need?' });
    fireEvent.click(within(services).getByRole('button', { name: /Get around/ }));
    const sheet = screen.getByRole('dialog');
    expect(
      within(sheet)
        .getByRole('link', { name: /Sylhet/ })
        .getAttribute('href'),
    ).toBe('/d/sylhet/rides');
    expect(
      within(sheet)
        .getByRole('link', { name: /All destinations/ })
        .getAttribute('href'),
    ).toBe('/search?type=rides');
  });

  it('shows the next trip in a Continue row for a returning visitor', () => {
    render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={SEEDED_DESTINATIONS}
          destination={null}
          searchIndex={[]}
          inventory={null}
          nextTrip={{ ref: 'BK-123', title: 'Sayeman Beach Resort', when: 'Fri 12 Dec' }}
        />
      </LanguageProvider>,
    );
    const link = screen.getByRole('link', { name: /Sayeman Beach Resort/ });
    expect(link.getAttribute('href')).toBe('/trips/BK-123');
  });

  it('shows an error with retry, not a blank page, when destinations fail to load', () => {
    render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={[]}
          destination={null}
          searchIndex={[]}
          inventory={null}
          loadFailed
        />
      </LanguageProvider>,
    );
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toMatch(/destinations/i);
    expect(screen.getByRole('link', { name: /Try again/i }).getAttribute('href')).toBe('/');
  });
  it('picks a place with the destination chips and the Destination select, with no map preview', () => {
    render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={SEEDED_DESTINATIONS}
          destination={null}
          searchIndex={[]}
          inventory={null}
        />
      </LanguageProvider>,
    );
    const chips = screen.getByRole('list', { name: 'Destinations' });
    expect(within(chips).getAllByRole('link')).toHaveLength(SEEDED_DESTINATIONS.length);

    fireEvent.change(screen.getByLabelText('Destination'), { target: { value: 'sylhet' } });
    expect((screen.getByLabelText('Destination') as HTMLSelectElement).value).toBe('sylhet');
    expect(screen.queryByRole('group', { name: 'Sylhet' })).toBeNull();
  });

  it('defaults DestinationsSection to Map view, toggles to List cards, and Pick on map restores Map view', () => {
    const { container } = render(
      <LanguageProvider initial="en">
        <DroneLandingView
          destinations={SEEDED_DESTINATIONS}
          destination={null}
          searchIndex={[]}
          inventory={null}
        />
      </LanguageProvider>,
    );

    const mapBtn = screen.getByRole('button', { name: 'Map' });
    const listBtn = screen.getByRole('button', { name: 'List' });
    expect(mapBtn.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByRole('group', { name: 'Tourist destinations map of Bangladesh' }),
    ).toBeTruthy();

    fireEvent.click(listBtn);
    expect(listBtn.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('[data-place-card="destination"]')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Pick on map/i }));
    expect(mapBtn.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByRole('group', { name: 'Tourist destinations map of Bangladesh' }),
    ).toBeTruthy();
  });
});

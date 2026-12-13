import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PhotoHero } from './photo-hero';
import { MorphHeroPlaceholder } from './morph-hero-placeholder';
import { setPendingMorph, usePendingMorph } from '@/lib/morph';

let pathname = '/d/sylhet';
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

afterEach(() => {
  setPendingMorph(null);
  vi.unstubAllGlobals();
  pathname = '/d/sylhet';
});

const SYLHET = { name: 'destination-photo-sylhet', photo: '/sylhet.webp', href: '/d/sylhet' };

describe('MorphHeroPlaceholder', () => {
  it('is a plain skeleton when no card is morphing', () => {
    const { container } = render(<MorphHeroPlaceholder />);
    const hero = container.querySelector('[data-part="hero"]')!;
    expect(hero.className).toContain('skeleton');
    expect(container.querySelector('img')).toBeNull();
  });

  it("shows the pressed card's photo while that card's page loads", () => {
    act(() => setPendingMorph(SYLHET));
    const { container } = render(<MorphHeroPlaceholder />);
    expect(container.querySelector('[data-morph="destination-photo-sylhet"]')).not.toBeNull();
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/sylhet.webp');
  });

  it('ignores a pending photo meant for another page', () => {
    act(() => setPendingMorph(SYLHET));
    pathname = '/d/rangamati';
    const { container } = render(<MorphHeroPlaceholder />);
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('PhotoHero', () => {
  function Pending() {
    return <output data-testid="pending">{usePendingMorph()?.name ?? ''}</output>;
  }

  it('renders the title over the photo and clears the pending morph once it arrives', () => {
    act(() => setPendingMorph(SYLHET));
    render(
      <>
        <PhotoHero photo="/sylhet.webp" morph="destination-photo-sylhet" label="Sylhet" lang="en">
          <h1>Sylhet</h1>
        </PhotoHero>
        <Pending />
      </>,
    );
    expect(screen.getByRole('region', { name: 'Sylhet' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sylhet' })).toBeTruthy();
    expect(screen.getByTestId('pending').textContent).toBe('');
  });
});

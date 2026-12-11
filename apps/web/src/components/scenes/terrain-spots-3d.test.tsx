import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { TerrainSpots3D } from './terrain-spots-3d';

// The WebGL chunk never loads in jsdom; the gate decides what shows.
vi.mock('./pin-scene-inner', () => ({ default: () => null }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

const spot = (slug: string, name: string, nameBn: string, lat: number, lng: number) => ({
  slug,
  name,
  nameBn,
  kind: 'VIEWPOINT' as const,
  description: null,
  latitude: lat,
  longitude: lng,
  openHours: null,
  entryInfo: null,
  beachPointCode: null,
  services: {},
});

const BANDARBAN = {
  slug: 'bandarban',
  name: 'Bandarban',
  nameBn: 'বান্দরবান',
  tagline: 'Hills',
  accent: 'HILL',
  latitude: 22.1953,
  longitude: 92.2184,
  mapZoom: 10,
  spotCount: 2,
  services: {},
  topAlert: null,
  description: null,
  content: {},
  spots: [
    spot('nilgiri', 'Nilgiri', 'নীলগিরি', 21.9114, 92.3239),
    spot('boga-lake', 'Boga Lake', 'বগা লেক', 21.9817, 92.4694),
  ],
  emergencyContacts: [],
  alerts: [],
} as unknown as DestinationDetailDto;

function webgl(available: boolean) {
  vi.stubGlobal('WebGLRenderingContext', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => (available ? ({} as RenderingContext) : null) as never,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('lite');
});

describe('TerrainSpots3D', () => {
  it('shows only the spot list in lite mode, with links to each spot', async () => {
    webgl(true);
    document.documentElement.classList.add('lite');
    render(<TerrainSpots3D destination={BANDARBAN} lang="en" />);

    const list = await screen.findByRole('list', { name: 'Spots' });
    const links = within(list).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/d/bandarban/s/nilgiri',
      '/d/bandarban/s/boga-lake',
    ]);
    expect(screen.queryByRole('button', { name: '3D' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Spots' })).toBeTruthy();
  });

  it('falls back to the list without WebGL', async () => {
    webgl(false);
    render(<TerrainSpots3D destination={BANDARBAN} lang="bn" />);
    const list = await screen.findByRole('list', { name: 'স্পটসমূহ' });
    expect(within(list).getByText('নীলগিরি')).toBeTruthy();
  });

  it('offers a 3D and list toggle when WebGL can run', () => {
    webgl(true);
    render(<TerrainSpots3D destination={BANDARBAN} lang="en" />);

    expect(screen.getByRole('heading', { name: 'Spots in 3D' })).toBeTruthy();
    const threeD = screen.getByRole('button', { name: '3D' });
    const list = screen.getByRole('button', { name: 'List' });
    expect(threeD.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('status').textContent).toContain('Loading 3D terrain');
    expect(screen.queryByRole('list', { name: 'Spots' })).toBeNull();

    fireEvent.click(list);
    expect(list.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('list', { name: 'Spots' })).toBeTruthy();
  });

  it('shows an empty state when the destination has no spots', () => {
    webgl(true);
    render(<TerrainSpots3D destination={{ ...BANDARBAN, spots: [] }} lang="en" />);
    expect(screen.getByText('No spots listed yet')).toBeTruthy();
  });
});

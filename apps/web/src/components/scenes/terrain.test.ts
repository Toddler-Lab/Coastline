import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEM_SOURCE_ID,
  TERRAIN_MAX_ZOOM,
  TERRAIN_REMOTE_URL,
  demSource,
  paletteFromTokens,
  resolveTerrainTileUrl,
  terrainStyle,
  tint,
} from './terrain';
import { BUNDLED_TERRAIN_TILES } from './terrain-tiles.generated';

const PUBLIC = path.resolve(__dirname, '../../../public');
const ORIGIN = 'http://localhost:3000';
const TOKENS: Record<string, string> = {
  '--bg': '#f7f5f0',
  '--accent-lake': '#2457a6',
  '--accent-forest': '#2f7d32',
  '--accent-hill': '#8a5a1f',
  '--accent-neutral': '#4f5b62',
};

describe('bundled terrain tiles', () => {
  it('covers Bangladesh and every seeded destination within the zoom cap', () => {
    expect(BUNDLED_TERRAIN_TILES.length).toBeGreaterThan(0);
    for (const key of BUNDLED_TERRAIN_TILES) {
      const z = Number(key.split('/')[0]);
      expect(z).toBeLessThanOrEqual(TERRAIN_MAX_ZOOM);
    }
    // Cox's Bazar at the cap and the whole country at a low zoom.
    expect(BUNDLED_TERRAIN_TILES).toContain('10/773/450');
    expect(BUNDLED_TERRAIN_TILES).toContain('6/47/27');
  });

  it('ships a file for every tile in the manifest', () => {
    const missing = BUNDLED_TERRAIN_TILES.filter(
      (key) => !existsSync(path.join(PUBLIC, 'terrain', `${key}.png`)),
    );
    expect(missing).toEqual([]);
  });
});

describe('resolveTerrainTileUrl', () => {
  it('keeps a bundled tile local, so scenes render offline', () => {
    const url = `${ORIGIN}/terrain/6/47/27.png`;
    expect(resolveTerrainTileUrl(url)).toBe(url);
  });

  it('sends a tile that is not bundled to AWS Terrain Tiles', () => {
    expect(resolveTerrainTileUrl(`${ORIGIN}/terrain/9/1/2.png`)).toBe(
      `${TERRAIN_REMOTE_URL}/9/1/2.png`,
    );
  });

  it('leaves every other request alone', () => {
    const url = 'https://tiles.openfreemap.org/styles/liberty';
    expect(resolveTerrainTileUrl(url)).toBe(url);
  });
});

describe('terrain style', () => {
  it('caps the DEM source zoom, which caps tile requests', () => {
    const source = demSource(ORIGIN);
    expect(source.maxzoom).toBe(TERRAIN_MAX_ZOOM);
    expect(source.encoding).toBe('terrarium');
    expect(source.tiles).toEqual([`${ORIGIN}/terrain/{z}/{x}/{y}.png`]);
    expect(source.attribution).toMatch(/Terrain Tiles/);
  });

  it('needs no tiles other than the local DEM and turns on 3D terrain', () => {
    const style = terrainStyle({ origin: ORIGIN, palette: paletteFromTokens((n) => TOKENS[n]!) });
    for (const source of Object.values(style.sources)) {
      expect(source.type).toBe('raster-dem');
    }
    expect(style.terrain?.source).toBe(DEM_SOURCE_ID);
    expect(style.layers.map((l) => l.type)).toEqual(['background', 'color-relief', 'hillshade']);
  });

  it('derives its colours from the design tokens', () => {
    const palette = paletteFromTokens((n) => TOKENS[n]!);
    expect(palette.background).toBe('#f7f5f0');
    expect(palette.sea).toBe(tint('#2457a6', 0.72));
    expect(palette.shadow).toBe('#4f5b62');
  });
});

describe('tint', () => {
  it('blends toward white', () => {
    expect(tint('#000000', 0)).toBe('#000000');
    expect(tint('#000000', 1)).toBe('#ffffff');
    expect(tint('#204060', 0.5)).toBe('#90a0b0');
  });

  it('returns values it cannot parse unchanged', () => {
    expect(tint('rgb(1 2 3)', 0.5)).toBe('rgb(1 2 3)');
  });
});

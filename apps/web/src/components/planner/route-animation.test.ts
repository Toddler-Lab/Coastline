import { createElement } from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GeoJsonLineString } from '@coastline/api-contracts';
import {
  computeCheckpointProgresses,
  sliceLineStringByProgress,
} from './route-animation';

const mapMockState = vi.hoisted(() => {
  const sources = new Map<string, { data: unknown; setData: ReturnType<typeof vi.fn> }>();
  const layers = new Map<string, Record<string, unknown>>();
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  let currentStyle: { glyphs?: string; sources?: Record<string, unknown> } = {};
  const easeTo = vi.fn();
  const fitBounds = vi.fn();
  const flyTo = vi.fn();
  const setPaintProperty = vi.fn((layerId: string, prop: string, value: unknown) => {
    const layer = layers.get(layerId) as { paint?: Record<string, unknown> } | undefined;
    if (layer) {
      layer.paint = { ...(layer.paint ?? {}), [prop]: value };
    }
  });
  const markers: Array<{ element: HTMLElement; remove: ReturnType<typeof vi.fn> }> = [];

  const reset = () => {
    sources.clear();
    layers.clear();
    listeners.clear();
    currentStyle = {};
    easeTo.mockClear();
    fitBounds.mockClear();
    flyTo.mockClear();
    setPaintProperty.mockClear();
    markers.length = 0;
  };

  return {
    sources,
    layers,
    listeners,
    get currentStyle() {
      return currentStyle;
    },
    set currentStyle(val: { glyphs?: string; sources?: Record<string, unknown> }) {
      currentStyle = val;
    },
    easeTo,
    fitBounds,
    flyTo,
    setPaintProperty,
    markers,
    reset,
    emit(event: string, payload?: unknown) {
      for (const cb of listeners.get(event) ?? []) {
        cb(payload);
      }
    },
  };
});

vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));

vi.mock('maplibre-gl', () => {
  class MockLngLatBounds {
    private empty = true;
    extend() {
      this.empty = false;
      return this;
    }
    isEmpty() {
      return this.empty;
    }
  }

  class MockNavigationControl {}

  class MockMarker {
    element: HTMLElement;
    remove = vi.fn(() => {
      this.element.remove();
    });
    constructor(opts: { element: HTMLElement }) {
      this.element = opts.element;
      mapMockState.markers.push({ element: this.element, remove: this.remove });
    }
    setLngLat() {
      return this;
    }
    addTo(map: { container?: HTMLElement }) {
      map.container?.appendChild(this.element);
      return this;
    }
  }

  class MockMap {
    container: HTMLElement;
    constructor(opts: { container: HTMLElement; style: { glyphs?: string } }) {
      this.container = opts.container;
      mapMockState.currentStyle = opts.style;
    }
    addControl = vi.fn();
    on = vi.fn((event: string, cb: (...args: unknown[]) => void) => {
      let set = mapMockState.listeners.get(event);
      if (!set) {
        set = new Set();
        mapMockState.listeners.set(event, set);
      }
      set.add(cb);
    });
    off = vi.fn((event: string, cb: (...args: unknown[]) => void) => {
      mapMockState.listeners.get(event)?.delete(cb);
    });
    setStyle = vi.fn((style: { glyphs?: string; sources?: Record<string, unknown> }) => {
      mapMockState.sources.clear();
      mapMockState.layers.clear();
      mapMockState.currentStyle = style;
    });
    getStyle = vi.fn(() => mapMockState.currentStyle);
    getLayer = vi.fn((id: string) => mapMockState.layers.get(id));
    addLayer = vi.fn((layer: { id: string } & Record<string, unknown>) => {
      mapMockState.layers.set(layer.id, {
        ...layer,
        paint: { ...((layer.paint as Record<string, unknown> | undefined) ?? {}) },
      });
    });
    getSource = vi.fn((id: string) => mapMockState.sources.get(id));
    addSource = vi.fn((id: string, def: { data: unknown }) => {
      const entry = {
        data: def.data,
        setData: vi.fn((next: unknown) => {
          entry.data = next;
        }),
      };
      mapMockState.sources.set(id, entry);
    });
    setPaintProperty = mapMockState.setPaintProperty;
    setLayoutProperty = vi.fn();
    setFilter = vi.fn();
    flyTo = mapMockState.flyTo;
    fitBounds = mapMockState.fitBounds;
    easeTo = mapMockState.easeTo;
    getCanvas = vi.fn(() => ({ style: { cursor: '' } }));
    queryRenderedFeatures = vi.fn(() => []);
    querySourceFeatures = vi.fn(() => []);
    remove = vi.fn();
  }

  return {
    LngLatBounds: MockLngLatBounds,
    Map: MockMap,
    Marker: MockMarker,
    NavigationControl: MockNavigationControl,
    setWorkerUrl: vi.fn(),
  };
});

import TourPlannerMapInner, { type RealMapPlace } from './tour-planner-map-inner';

describe('sliceLineStringByProgress', () => {
  it('returns [] at progress 0 and full coords at progress 1', () => {
    const coords: [number, number][] = [
      [91.97, 21.42],
      [91.98, 21.42],
      [91.99, 21.42],
    ];

    expect(sliceLineStringByProgress(coords, 0)).toEqual([]);
    expect(sliceLineStringByProgress(coords, -0.2)).toEqual([]);
    expect(sliceLineStringByProgress(coords, 1)).toEqual(coords);
    expect(sliceLineStringByProgress(coords, 1.5)).toEqual(coords);
  });

  it('returns [] for fewer than 2 coordinates', () => {
    expect(sliceLineStringByProgress([], 0.5)).toEqual([]);
    expect(sliceLineStringByProgress([[91.97, 21.42]], 0.5)).toEqual([]);
  });

  it('slices coordinates smoothly by cumulative segment distance', () => {
    const coords: [number, number][] = [
      [91.97, 21.42],
      [91.98, 21.42],
      [91.99, 21.42],
    ];

    const mid = sliceLineStringByProgress(coords, 0.5);
    expect(mid.length).toBeGreaterThanOrEqual(2);
    expect(mid[0]).toEqual([91.97, 21.42]);
    expect(mid[mid.length - 1]![0]).toBeCloseTo(91.98, 4);
    expect(mid[mid.length - 1]![1]).toBeCloseTo(21.42, 4);

    // Unequal segments: [0,0] -> [1,0] (len 1), [1,0] -> [3,0] (len 2), total = 3
    const unequal: [number, number][] = [
      [0, 0],
      [1, 0],
      [3, 0],
    ];
    const quarter = sliceLineStringByProgress(unequal, 0.25); // 0.75 along first segment
    expect(quarter).toHaveLength(2);
    expect(quarter[1]![0]).toBeCloseTo(0.75, 4);
    expect(quarter[1]![1]).toBeCloseTo(0, 4);

    const half = sliceLineStringByProgress(unequal, 0.5); // 1.5 total -> 0.5 into second segment => 1.5
    expect(half).toHaveLength(3);
    expect(half[1]).toEqual([1, 0]);
    expect(half[2]![0]).toBeCloseTo(1.5, 4);
    expect(half[2]![1]).toBeCloseTo(0, 4);
  });

  it('handles duplicate consecutive points without NaN', () => {
    const coords: [number, number][] = [
      [91.97, 21.42],
      [91.97, 21.42],
      [91.99, 21.42],
    ];

    const mid = sliceLineStringByProgress(coords, 0.5);
    expect(mid.length).toBeGreaterThanOrEqual(2);
    const tip = mid[mid.length - 1]!;
    expect(Number.isFinite(tip[0])).toBe(true);
    expect(Number.isFinite(tip[1])).toBe(true);
    expect(tip[0]).toBeCloseTo(91.98, 4);
  });
});

describe('computeCheckpointProgresses', () => {
  it('returns {} when route has fewer than 2 points', () => {
    expect(
      computeCheckpointProgresses([], [{ id: 'cp1', latitude: 21.42, longitude: 91.98 }]),
    ).toEqual({});
    expect(
      computeCheckpointProgresses(
        [[91.97, 21.42]],
        [{ id: 'cp1', latitude: 21.42, longitude: 91.98 }],
      ),
    ).toEqual({});
  });

  it('returns ordered 0..1 progress along route for checkpoints', () => {
    const coords: [number, number][] = [
      [91.97, 21.42],
      [91.99, 21.42],
    ];
    const single = computeCheckpointProgresses(coords, [
      { id: 'cp1', latitude: 21.42, longitude: 91.98 },
    ]);
    expect(single.cp1).toBeGreaterThan(0.4);
    expect(single.cp1).toBeLessThan(0.6);

    const multi = computeCheckpointProgresses(
      [
        [91.97, 21.42],
        [91.98, 21.42],
        [92.0, 21.42],
      ],
      [
        { id: 'cp1', latitude: 21.421, longitude: 91.975 },
        { id: 'cp2', latitude: 21.419, longitude: 91.99 },
      ],
    );

    expect(multi.cp1).toBeGreaterThan(0);
    expect(multi.cp2).toBeLessThan(1);
    expect(multi.cp1).toBeLessThan(multi.cp2!);
  });
});

function makePlace(id: string, name: string, lat: number, lon: number): RealMapPlace {
  return {
    id,
    name,
    category: 'TOURIST_SPOT',
    subtitle: 'Place',
    latitude: lat,
    longitude: lon,
    sourceName: 'Coastline',
  };
}

describe('TourPlannerMapInner animation, ghost line, hover sync & glyphs guard', () => {
  const origin = makePlace('origin-a', 'Laboni Beach', 21.42, 91.97);
  const cp1 = makePlace('cp-1', 'Sugandha Point', 21.42, 91.98);
  const destination = makePlace('dest-b', 'Inani Beach', 21.42, 91.99);
  const geom1: GeoJsonLineString = {
    type: 'LineString',
    coordinates: [
      [91.97, 21.42],
      [91.98, 21.42],
      [91.99, 21.42],
    ],
  };
  const geom2: GeoJsonLineString = {
    type: 'LineString',
    coordinates: [
      [91.97, 21.42],
      [91.985, 21.425],
      [92.0, 21.43],
    ],
  };

  let rafCallbacks: Array<{ id: number; cb: FrameRequestCallback }>;
  let nextRafId: number;
  let cancelRafSpy: { mock: { calls: unknown[][] } };

  beforeEach(() => {
    mapMockState.reset();
    document.documentElement.classList.remove('lite');
    rafCallbacks = [];
    nextRafId = 1;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = nextRafId++;
      rafCallbacks.push({ id, cb });
      return id;
    });
    cancelRafSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation((id) => {
        rafCallbacks = rafCallbacks.filter((item) => item.id !== id);
      });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.classList.remove('lite');
  });

  it('skips text-field symbol layers when map style has no glyphs (offline mode)', () => {
    render(
      createElement(TourPlannerMapInner, {
        origin,
        checkpoints: [],
        destination,
        geometry: null,
        isDemoGeometry: false,
      }),
    );

    act(() => {
      mapMockState.emit('error', { sourceId: 'openmaptiles' });
      mapMockState.emit('style.load');
    });

    expect(mapMockState.layers.has('coastline-places-clusters')).toBe(true);
    expect(mapMockState.layers.has('coastline-places-unclustered-pin')).toBe(true);
    expect(mapMockState.layers.has('coastline-places-cluster-count')).toBe(false);
    expect(mapMockState.layers.has('coastline-places-unclustered-label')).toBe(false);
  });

  it('draws progressively over ~550ms, reveals checkpoints along route, and cancels rAF + shows ghost line on rapid edit', () => {
    const { rerender, container } = render(
      createElement(TourPlannerMapInner, {
        origin,
        checkpoints: [cp1],
        destination,
        geometry: geom1,
        isDemoGeometry: false,
        loadingRoute: false,
        reducedMotion: false,
      }),
    );

    act(() => {
      mapMockState.emit('style.load');
    });

    // Animation started; checkpoint cp-1 starts hidden at progress 0
    expect(rafCallbacks).toHaveLength(1);
    const cpMarker = container.querySelector('[data-stop-id="cp-1"]') as HTMLElement | null;
    expect(cpMarker).not.toBeNull();
    expect(cpMarker!.style.opacity).toBe('0');

    // Advance partway (~120ms -> eased ~0.52 > 0.5 checkpoint progress)
    act(() => {
      const frame1 = rafCallbacks.shift()!;
      frame1.cb(1000);
    });
    act(() => {
      const frame2 = rafCallbacks.shift()!;
      frame2.cb(1120);
    });

    const activeData = mapMockState.sources.get('coastline-planner-route')?.data as {
      geometry: { coordinates: [number, number][] };
    };
    expect(activeData.geometry.coordinates.length).toBeGreaterThanOrEqual(2);
    expect(cpMarker!.style.opacity).toBe('1');
    expect(rafCallbacks).toHaveLength(1);

    // Rapid route edit while rAF is still in flight -> cancels rAF and shows dashed ghost line
    rerender(
      createElement(TourPlannerMapInner, {
        origin,
        checkpoints: [cp1],
        destination,
        geometry: geom1,
        isDemoGeometry: false,
        loadingRoute: true,
        reducedMotion: false,
      }),
    );

    expect(cancelRafSpy).toHaveBeenCalled();
    expect(rafCallbacks).toHaveLength(0);

    const ghostLayer = mapMockState.layers.get('coastline-planner-route-ghost') as {
      paint?: Record<string, unknown>;
    };
    expect(ghostLayer?.paint).toMatchObject({
      'line-color': '#006A4E',
      'line-dasharray': [2, 2],
      'line-opacity': 0.32,
    });
    const ghostData = mapMockState.sources.get('coastline-planner-route-ghost-source')?.data as {
      geometry: { coordinates: [number, number][] };
    };
    expect(ghostData.geometry.coordinates).toEqual(geom1.coordinates);

    // New geometry arrives -> ghost clears, new animation draws and completes cleanly
    rerender(
      createElement(TourPlannerMapInner, {
        origin,
        checkpoints: [cp1],
        destination,
        geometry: geom2,
        isDemoGeometry: false,
        loadingRoute: false,
        reducedMotion: false,
      }),
    );

    expect(
      (
        mapMockState.layers.get('coastline-planner-route-ghost') as {
          paint?: Record<string, unknown>;
        }
      )?.paint?.['line-opacity'],
    ).toBe(0);

    act(() => {
      const f1 = rafCallbacks.shift()!;
      f1.cb(2000);
    });
    act(() => {
      const f2 = rafCallbacks.shift()!;
      f2.cb(2600);
    });

    const finalData = mapMockState.sources.get('coastline-planner-route')?.data as {
      geometry: { coordinates: [number, number][] };
    };
    expect(finalData.geometry.coordinates).toEqual(geom2.coordinates);
    expect(rafCallbacks).toHaveLength(0);
  });

  it('highlights hovered stop marker and calls easeTo when !reducedMotion, but skips progressive draw and easeTo in reducedMotion / lite mode', () => {
    const { rerender, container } = render(
      createElement(TourPlannerMapInner, {
        origin,
        checkpoints: [cp1],
        destination,
        geometry: geom1,
        isDemoGeometry: false,
        hoveredStopId: null,
        reducedMotion: false,
      }),
    );

    act(() => {
      mapMockState.emit('style.load');
    });

    // Hovering a stop highlights its marker and glides camera
    rerender(
      createElement(TourPlannerMapInner, {
        origin,
        checkpoints: [cp1],
        destination,
        geometry: geom1,
        isDemoGeometry: false,
        hoveredStopId: 'cp-1',
        reducedMotion: false,
      }),
    );

    const cpMarker = container.querySelector('[data-stop-id="cp-1"]') as HTMLElement;
    expect(cpMarker.dataset.hovered).toBe('true');
    expect(mapMockState.easeTo).toHaveBeenCalledWith({
      center: [cp1.longitude, cp1.latitude],
      duration: 350,
    });

    // Switching to reducedMotion cancels animation, draws full route + markers immediately, and skips easeTo
    mapMockState.easeTo.mockClear();
    rerender(
      createElement(TourPlannerMapInner, {
        origin,
        checkpoints: [cp1],
        destination,
        geometry: geom2,
        isDemoGeometry: false,
        hoveredStopId: 'dest-b',
        reducedMotion: true,
      }),
    );

    expect(rafCallbacks).toHaveLength(0);
    const activeData = mapMockState.sources.get('coastline-planner-route')?.data as {
      geometry: { coordinates: [number, number][] };
    };
    expect(activeData.geometry.coordinates).toEqual(geom2.coordinates);
    expect(cpMarker.style.opacity).toBe('1');
    const destMarker = container.querySelector('[data-stop-id="dest-b"]') as HTMLElement;
    expect(destMarker.dataset.hovered).toBe('true');
    expect(mapMockState.easeTo).not.toHaveBeenCalled();

    // Lite class also suppresses easeTo and progressive animation
    document.documentElement.classList.add('lite');
    rerender(
      createElement(TourPlannerMapInner, {
        origin,
        checkpoints: [cp1],
        destination,
        geometry: geom1,
        isDemoGeometry: false,
        hoveredStopId: 'origin-a',
        reducedMotion: false,
      }),
    );
    expect(mapMockState.easeTo).not.toHaveBeenCalled();
    expect(rafCallbacks).toHaveLength(0);
  });
});

import { describe, expect, it } from 'vitest';
import {
  clearPlannerSession,
  getPlannerReturnRoute,
  loadPlannerSession,
  PLANNER_SESSION_STORAGE_KEY,
  savePlannerSession,
  withPlannerReturnQuery,
  type PlannerSessionState,
} from './planner-session';
import type { RealMapPlace } from './tour-planner-map-inner';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

const SAMPLE_ORIGIN: RealMapPlace = {
  id: 'spot:laboni-beach',
  name: 'Laboni Beach',
  nameBn: 'লাবণী সৈকত',
  category: 'TOURIST_SPOT',
  subtitle: "Beach · Cox's Bazar",
  latitude: 21.4285,
  longitude: 91.9705,
  sourceName: 'Coastline',
  href: '/d/coxs-bazar/s/laboni-beach',
  listingPublicId: null,
  imageUrl: 'https://example.com/laboni.jpg',
  fromPriceMinor: null,
  currency: null,
  ratingAvg: null,
  ratingCount: null,
  bookHref: null,
  listingType: 'SPOT',
};

const SAMPLE_CHECKPOINT: RealMapPlace = {
  id: 'hotel:sayeman-beach-resort',
  name: 'Sayeman Beach Resort',
  nameBn: 'সায়মন বিচ রিসোর্ট',
  category: 'TOURIST_SPOT',
  subtitle: "Kolatoli · Cox's Bazar",
  latitude: 21.4143,
  longitude: 91.9843,
  sourceName: 'Coastline',
  href: '/l/hotel-sayeman-beach-resort',
  listingPublicId: 'LST-HOTEL-001',
  imageUrl: 'https://example.com/sayeman.jpg',
  fromPriceMinor: 1250000,
  currency: 'BDT',
  ratingAvg: 4.8,
  ratingCount: 34,
  bookHref: '/l/hotel-sayeman-beach-resort/book',
  listingType: 'STAY',
};

const SAMPLE_DESTINATION: RealMapPlace = {
  id: 'spot:inani-beach',
  name: 'Inani Beach',
  nameBn: 'ইনানী সৈকত',
  category: 'NATURE',
  subtitle: "Marine Drive · Cox's Bazar",
  latitude: 21.2135,
  longitude: 92.048,
  sourceName: 'Coastline',
  href: '/d/coxs-bazar/s/inani-beach',
};

describe('planner-session', () => {
  it('returns null when storage is empty or unavailable', () => {
    const storage = createMemoryStorage();
    expect(loadPlannerSession(storage)).toBeNull();
  });

  it('returns null safely on corrupt JSON or invalid shapes without throwing', () => {
    const storage = createMemoryStorage();
    const corruptPayloads = [
      '{not valid json',
      'null',
      '[]',
      '123',
      JSON.stringify({}),
      JSON.stringify({ activeRegion: '', origin: null, checkpoints: [], destination: null }),
      JSON.stringify({ activeRegion: 'coxs-bazar', origin: null, checkpoints: 'bad', destination: null }),
      JSON.stringify({
        activeRegion: 'coxs-bazar',
        origin: { id: 'a', name: 'Bad', category: 'TOURIST_SPOT', subtitle: '', latitude: 'not-num', longitude: 91.9, sourceName: 'Coastline' },
        checkpoints: [],
        destination: null,
      }),
      JSON.stringify({
        activeRegion: 'coxs-bazar',
        origin: SAMPLE_ORIGIN,
        checkpoints: [{ id: '', name: 'No ID', category: 'FOOD', subtitle: '', latitude: 21.4, longitude: 91.9, sourceName: 'Coastline' }],
        destination: SAMPLE_DESTINATION,
      }),
      JSON.stringify({
        activeRegion: 'coxs-bazar',
        origin: { ...SAMPLE_ORIGIN, category: 'INVALID_CATEGORY' },
        checkpoints: [],
        destination: null,
      }),
    ];

    for (const payload of corruptPayloads) {
      storage.setItem('coastline:planner:route:v1', payload);
      expect(() => loadPlannerSession(storage)).not.toThrow();
      expect(loadPlannerSession(storage)).toBeNull();
    }

    const throwingStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    } as unknown as Storage;

    expect(() => loadPlannerSession(throwingStorage)).not.toThrow();
    expect(loadPlannerSession(throwingStorage)).toBeNull();
    expect(() =>
      savePlannerSession(
        { activeRegion: 'coxs-bazar', origin: SAMPLE_ORIGIN, checkpoints: [], destination: null },
        throwingStorage,
      ),
    ).not.toThrow();
  });

  it('savePlannerSession and loadPlannerSession round-trip route state cleanly', () => {
    const storage = createMemoryStorage();
    const state: PlannerSessionState = {
      activeRegion: 'coxs-bazar',
      origin: SAMPLE_ORIGIN,
      checkpoints: [SAMPLE_CHECKPOINT],
      destination: SAMPLE_DESTINATION,
    };

    savePlannerSession(state, storage);
    expect(loadPlannerSession(storage)).toEqual(state);

    const cleared: PlannerSessionState = {
      activeRegion: 'sylhet',
      origin: null,
      checkpoints: [],
      destination: null,
    };
    savePlannerSession(cleared, storage);
    expect(loadPlannerSession(storage)).toEqual(cleared);
  });

  it('withPlannerReturnQuery appends ?from=plan and preserves existing query params and hashes', () => {
    expect(withPlannerReturnQuery('/l/hotel-sea-pearl/book')).toBe(
      '/l/hotel-sea-pearl/book?from=plan',
    );
    expect(withPlannerReturnQuery('/l/hotel-sea-pearl/book?room=deluxe')).toBe(
      '/l/hotel-sea-pearl/book?room=deluxe&from=plan',
    );
    expect(withPlannerReturnQuery('/l/hotel-sea-pearl#rooms')).toBe(
      '/l/hotel-sea-pearl?from=plan#rooms',
    );
    expect(withPlannerReturnQuery('/l/hotel-sea-pearl/book?room=deluxe#summary')).toBe(
      '/l/hotel-sea-pearl/book?room=deluxe&from=plan#summary',
    );
    expect(withPlannerReturnQuery('/l/hotel-sea-pearl?from=search')).toBe(
      '/l/hotel-sea-pearl?from=plan',
    );
    expect(withPlannerReturnQuery('/l/hotel-sea-pearl/book', 'rt-abc123')).toBe(
      '/l/hotel-sea-pearl/book?from=plan&route=RT-ABC123',
    );
  });

  it('getPlannerReturnRoute validates share codes and clearPlannerSession removes storage key', () => {
    expect(getPlannerReturnRoute({ from: 'plan', route: 'rt-1a2b3c' })).toBe('RT-1A2B3C');
    expect(getPlannerReturnRoute({ from: 'plan', route: '../evil' })).toBeNull();
    expect(getPlannerReturnRoute(undefined)).toBeNull();

    const storage = createMemoryStorage();
    savePlannerSession(
      { activeRegion: 'coxs-bazar', origin: SAMPLE_ORIGIN, checkpoints: [], destination: null },
      storage,
    );
    expect(storage.getItem(PLANNER_SESSION_STORAGE_KEY)).not.toBeNull();
    clearPlannerSession(storage);
    expect(storage.getItem(PLANNER_SESSION_STORAGE_KEY)).toBeNull();
  });
});

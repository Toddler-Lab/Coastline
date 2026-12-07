import { describe, expect, it } from 'vitest';
import { LANG_COOKIE, MESSAGES, localizedName, parseLanguage, translate } from './i18n';

describe('parseLanguage', () => {
  it('defaults to English when the cookie is missing or unknown', () => {
    expect(parseLanguage(undefined)).toBe('en');
    expect(parseLanguage('')).toBe('en');
    expect(parseLanguage('fr')).toBe('en');
  });

  it('reads Bangla from the cookie', () => {
    expect(parseLanguage('bn')).toBe('bn');
    expect(LANG_COOKIE).toBe('coastline_lang');
  });
});

describe('MESSAGES', () => {
  const entries = Object.entries(MESSAGES) as Array<[string, { en: string; bn: string }]>;

  it('has non-empty English and Bangla copy for every key', () => {
    for (const [key, entry] of entries) {
      expect(entry.en.trim(), key).not.toBe('');
      expect(entry.bn.trim(), key).not.toBe('');
    }
  });

  it('writes the Bangla copy in Bangla script', () => {
    for (const [key, entry] of entries) {
      expect(/[ঀ-৿]/.test(entry.bn), key).toBe(true);
    }
  });

  it('uses the same placeholders in both languages', () => {
    const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [key, entry] of entries) {
      expect(names(entry.bn), key).toEqual(names(entry.en));
    }
  });

  it('covers each visitor area named in WP-29', () => {
    const prefixes = new Set(entries.map(([key]) => key.split('.')[0]));
    for (const area of [
      'nav',
      'common',
      'status',
      'explore',
      'destinations',
      'spot',
      'know',
      'search',
      'nearby',
      'listing',
      'checkout',
      'trips',
      'saved',
      'help',
      'emergency',
      'lostFound',
      'complaints',
    ]) {
      expect(prefixes.has(area), area).toBe(true);
    }
  });

  it('never implies government endorsement or emergency dispatch', () => {
    for (const [key, entry] of entries) {
      expect(entry.en, key).not.toMatch(
        /government[- ](approved|endorsed)|we dispatch|verified by (the )?police|official (tariff|rate)s? apply/i,
      );
    }
    expect(MESSAGES['emergency.noDispatch'].en).toMatch(/does not dispatch/);
    expect(MESSAGES['emergency.noDispatch'].bn).toMatch(/পাঠায় না/);
    expect(MESSAGES['know.source'].en).toMatch(/not an official notice/);
    expect(MESSAGES['help.faq.prices.a'].en).toMatch(/not official tariffs/);
  });
});

describe('translate', () => {
  it('returns the copy for the active language', () => {
    expect(translate('en', 'nav.trips')).toBe('Trips');
    expect(translate('bn', 'nav.trips')).toBe('ট্রিপ');
  });

  it('fills placeholders and writes numbers with Bangla digits in Bangla', () => {
    expect(translate('en', 'spot.bedsFreeOf', { free: 12, total: 40 })).toBe('12 of 40 free');
    expect(translate('bn', 'spot.bedsFreeOf', { free: 12, total: 40 })).toBe(
      '৪০টির মধ্যে ১২টি খালি',
    );
  });

  it('inserts strings as given and leaves unknown placeholders alone', () => {
    expect(translate('bn', 'spot.diningAt', { name: 'Laboni 2024' })).toBe('Laboni 2024-এ খাবার');
    expect(translate('en', 'spot.diningAt')).toBe('Dining at {name}');
  });
});

describe('localizedName', () => {
  it('shows the Bangla name when Bangla is active', () => {
    expect(localizedName({ name: "Cox's Bazar", nameBn: 'কক্সবাজার' }, 'bn')).toBe('কক্সবাজার');
    expect(localizedName({ title: 'Sea Pearl', titleBn: 'সি পার্ল' }, 'bn')).toBe('সি পার্ল');
    expect(localizedName({ label: 'Tourist police', labelBn: 'ট্যুরিস্ট পুলিশ' }, 'bn')).toBe(
      'ট্যুরিস্ট পুলিশ',
    );
  });

  it('keeps the English name in English', () => {
    expect(localizedName({ name: "Cox's Bazar", nameBn: 'কক্সবাজার' }, 'en')).toBe("Cox's Bazar");
    expect(localizedName({ title: 'Sea Pearl', titleBn: 'সি পার্ল' }, 'en')).toBe('Sea Pearl');
  });

  it('falls back to English when no Bangla name is entered', () => {
    expect(localizedName({ name: 'Laboni Beach', nameBn: null }, 'bn')).toBe('Laboni Beach');
    expect(localizedName({ name: 'Laboni Beach' }, 'bn')).toBe('Laboni Beach');
    expect(localizedName({ title: 'Kayak tour', titleBn: '   ' }, 'bn')).toBe('Kayak tour');
  });
});

describe('listingTypeLabel', () => {
  it('names every listing type in both languages', async () => {
    const { LISTING_TYPES } = await import('@coastline/api-contracts');
    const { listingTypeLabel } = await import('./i18n');
    for (const type of LISTING_TYPES) {
      expect(listingTypeLabel(type, 'en')).toMatch(/^[A-Z][a-z]+$/);
      expect(listingTypeLabel(type, 'bn')).toMatch(/[ঀ-৿]/);
    }
    expect(listingTypeLabel('BOAT', 'bn')).toBe('নৌকা');
  });
});

import { describe, expect, it } from 'vitest';
import { isLite } from './motion';

const nav = (connection?: object, deviceMemory?: number) =>
  ({ connection, deviceMemory }) as unknown as Navigator;

describe('isLite (design.md §3.7 adaptive)', () => {
  it('is off on a capable device with a fast connection', () => {
    expect(isLite(nav({ effectiveType: '4g', saveData: false }, 8))).toBe(false);
  });

  it('turns on for Save-Data', () => {
    expect(isLite(nav({ saveData: true, effectiveType: '4g' }, 8))).toBe(true);
  });

  it('turns on for 2G and 3G effective types', () => {
    expect(isLite(nav({ effectiveType: 'slow-2g' }, 8))).toBe(true);
    expect(isLite(nav({ effectiveType: '2g' }, 8))).toBe(true);
    expect(isLite(nav({ effectiveType: '3g' }, 8))).toBe(true);
  });

  it('turns on for 2 GB of device memory or less', () => {
    expect(isLite(nav({ effectiveType: '4g' }, 2))).toBe(true);
    expect(isLite(nav({ effectiveType: '4g' }, 1))).toBe(true);
  });

  it('stays off when the browser exposes no hints', () => {
    expect(isLite(nav(undefined, undefined))).toBe(false);
  });
});

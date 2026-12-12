import { describe, expect, it } from 'vitest';
import {
  colorForDiningTableState,
  computeDiningCameraPreset,
  isDiningTableInteractive,
} from './dining-3d-scene';
import { layoutDiningTables3D } from './dining-3d-layout';

describe('dining-3d-scene helpers', () => {
  it('only treats free and selected tables as interactive', () => {
    expect(isDiningTableInteractive('free')).toBe(true);
    expect(isDiningTableInteractive('selected')).toBe(true);
    expect(isDiningTableInteractive('booked')).toBe(false);
    expect(isDiningTableInteractive('too-small')).toBe(false);
  });

  it('maps every dining table state to a distinct hex color', () => {
    const states = ['free', 'selected', 'booked', 'too-small'] as const;
    const colors = states.map((s) => colorForDiningTableState(s));
    for (const c of colors) {
      expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(new Set(colors).size).toBe(states.length);
  });

  it('computes valid finite camera presets above floor for small and large venues', () => {
    const smallLayout = layoutDiningTables3D([
      { id: 't1', code: 'T1', seats: 2, state: 'free' },
      { id: 't2', code: 'T2', seats: 4, state: 'selected' },
    ]);
    const largeLayout = layoutDiningTables3D(
      Array.from({ length: 24 }, (_, idx) => ({
        id: `t-${idx}`,
        code: `T${idx + 1}`,
        seats: [2, 4, 6, 8][idx % 4],
        state: 'free' as const,
      })),
    );

    for (const layout of [smallLayout, largeLayout]) {
      for (const preset of ['overview', 'floor', 'top'] as const) {
        const pose = computeDiningCameraPreset(preset, layout);
        expect(pose.pos).toHaveLength(3);
        expect(pose.target).toHaveLength(3);
        for (const n of [...pose.pos, ...pose.target]) {
          expect(Number.isFinite(n)).toBe(true);
        }
        expect(pose.pos[1]).toBeGreaterThan(1);
      }
    }
  });
});

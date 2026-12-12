import { describe, expect, it } from 'vitest';
import {
  colorForSunbedState,
  computeCameraPresetPose,
  isBedInteractiveState,
} from './sunbed-3d-scene';

describe('sunbed-3d-scene helpers', () => {
  it('only treats free and selected beds as interactive', () => {
    expect(isBedInteractiveState('free')).toBe(true);
    expect(isBedInteractiveState('selected')).toBe(true);
    expect(isBedInteractiveState('booked')).toBe(false);
    expect(isBedInteractiveState('mine')).toBe(false);
    expect(isBedInteractiveState('off')).toBe(false);
  });

  it('maps every sunbed state to a distinct hex color', () => {
    const states = ['free', 'selected', 'mine', 'booked', 'off'] as const;
    const colors = states.map((s) => colorForSunbedState(s));
    for (const c of colors) {
      expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(new Set(colors).size).toBe(states.length);
  });

  it('computes valid finite camera presets above ground for small and large bounds', () => {
    const smallBounds = { minX: -6, maxX: 6, minZ: -4, maxZ: -1 };
    const largeBounds = { minX: -30, maxX: 30, minZ: -16, maxZ: -1 };

    for (const bounds of [smallBounds, largeBounds]) {
      for (const preset of ['overview', 'waterline', 'top'] as const) {
        const pose = computeCameraPresetPose(preset, bounds);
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

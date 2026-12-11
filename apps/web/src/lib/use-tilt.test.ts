import { describe, expect, it } from 'vitest';
import { MAX_TILT_DEG, tiltFor } from './use-tilt';

describe('tiltFor', () => {
  it('is flat at the centre', () => {
    expect(tiltFor(50, 50, 100, 100)).toEqual({ rotateX: 0, rotateY: 0 });
  });

  it('tilts toward the pointer, up to the design limit of 7 degrees', () => {
    expect(MAX_TILT_DEG).toBe(7);
    expect(tiltFor(100, 50, 100, 100)).toEqual({ rotateX: 0, rotateY: 7 });
    expect(tiltFor(0, 0, 100, 100)).toEqual({ rotateX: 7, rotateY: -7 });
    expect(tiltFor(50, 100, 100, 100)).toEqual({ rotateX: -7, rotateY: 0 });
  });

  it('clamps a pointer outside the card and ignores an empty box', () => {
    expect(tiltFor(500, -40, 100, 100)).toEqual({ rotateX: 7, rotateY: 7 });
    expect(tiltFor(10, 10, 0, 0)).toEqual({ rotateX: 0, rotateY: 0 });
  });
});

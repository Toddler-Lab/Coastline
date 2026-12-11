import { describe, expect, it } from 'vitest';
import { layoutPinSides, pinSides } from './pin-sides';

const DESTINATIONS = [
  { id: 'coxs-bazar', latitude: 21.385, longitude: 91.995 },
  { id: 'sylhet', latitude: 25.05, longitude: 91.93 },
  { id: 'rangamati', latitude: 22.65, longitude: 92.2 },
  { id: 'bandarban', latitude: 22.1953, longitude: 92.2184 },
  { id: 'sundarbans', latitude: 21.9497, longitude: 89.1833 },
];

describe('pinSides', () => {
  it('puts close neighbours on opposite sides', () => {
    const sides = pinSides(DESTINATIONS);
    expect(sides.get('rangamati')).not.toBe(sides.get('bandarban'));
    expect(sides.get('bandarban')).not.toBe(sides.get('coxs-bazar'));
  });

  it('runs a pin with no near neighbour to the right', () => {
    const sides = pinSides(DESTINATIONS);
    expect(sides.get('sylhet')).toBe('right');
    expect(sides.get('sundarbans')).toBe('right');
  });
});

describe('layoutPinSides', () => {
  it('sends a label to the free side when its right side would cover a neighbour', () => {
    const sides = layoutPinSides([
      { id: 'a', x: 100, y: 100, width: 150 },
      { id: 'b', x: 120, y: 110, width: 150 },
    ]);
    expect(sides.get('a')).toBe('right');
    expect(sides.get('b')).toBe('left');
  });

  it('keeps labels on the right when nothing is in the way', () => {
    const sides = layoutPinSides([
      { id: 'a', x: 100, y: 100, width: 150 },
      { id: 'b', x: 100, y: 300, width: 150 },
    ]);
    expect([...sides.values()]).toEqual(['right', 'right']);
  });
});

import { describe, expect, it } from 'vitest';
import { layoutPinLabels, pinSides } from './pin-sides';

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

describe('layoutPinLabels', () => {
  // Six beaches a few px apart, as Cox's Bazar draws on a tilted camera.
  const CLUSTER = [
    { id: 'sugandha', x: 300, y: 200, width: 150 },
    { id: 'kolatoli', x: 330, y: 205, width: 150 },
    { id: 'laboni', x: 310, y: 215, width: 130 },
    { id: 'himchari', x: 320, y: 225, width: 130 },
    { id: 'inani', x: 305, y: 240, width: 120 },
    { id: 'patuartek', x: 315, y: 248, width: 160 },
  ];

  function boxes(placements: Map<string, string>) {
    return CLUSTER.filter((p) => placements.get(p.id) !== 'dot').map((p) => {
      const side = placements.get(p.id);
      const left = side === 'right' ? p.x - 15 : p.x + 15 - p.width;
      return { left, right: left + p.width, top: p.y - 22, bottom: p.y + 22 };
    });
  }

  it('collapses labels that would still cover a placed label, so no two labels overlap', () => {
    const placements = layoutPinLabels(CLUSTER);
    const shown = boxes(placements);
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        const a = shown[i]!;
        const b = shown[j]!;
        const overlaps =
          Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
          Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
        expect(overlaps).toBe(false);
      }
    }
    expect([...placements.values()]).toContain('dot');
  });

  it("never lets a label cover another pin's dot", () => {
    const placements = layoutPinLabels(CLUSTER);
    for (const owner of CLUSTER) {
      const side = placements.get(owner.id);
      if (side === 'dot') continue;
      const left = side === 'right' ? owner.x - 15 : owner.x + 15 - owner.width;
      const box = { left, right: left + owner.width, top: owner.y - 22, bottom: owner.y + 22 };
      for (const pin of CLUSTER) {
        if (pin.id === owner.id) continue;
        const covered =
          pin.x + 8 > box.left &&
          pin.x - 8 < box.right &&
          pin.y + 8 > box.top &&
          pin.y - 8 < box.bottom;
        expect(covered, `${owner.id} covers ${pin.id}`).toBe(false);
      }
    }
  });

  it('always shows the chosen pin as a label, ahead of its neighbours', () => {
    const placements = layoutPinLabels(CLUSTER, 'inani');
    expect(placements.get('inani')).not.toBe('dot');
    expect(placements.get('patuartek')).toBe('dot');
  });

  it('keeps every label when nothing collides', () => {
    const placements = layoutPinLabels([
      { id: 'a', x: 100, y: 100, width: 150 },
      { id: 'b', x: 100, y: 300, width: 150 },
    ]);
    expect([...placements.values()]).toEqual(['right', 'right']);
  });
});

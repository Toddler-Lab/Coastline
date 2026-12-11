export type PinSide = 'left' | 'right';

/** Pins closer than this (degrees) can collide at country zoom. */
const NEAR = 1;

/**
 * Which side each pin's label runs to. Working from north to south, a pin takes the side opposite
 * its nearest already-placed neighbour within NEAR degrees, so close places (the Chittagong Hill
 * Tracts at country zoom) do not cover each other; a pin with no near neighbour runs right.
 */
export function pinSides(
  pins: { id: string; latitude: number; longitude: number }[],
): Map<string, PinSide> {
  const order = [...pins].sort((a, b) => b.latitude - a.latitude);
  const placed: { latitude: number; longitude: number; side: PinSide }[] = [];
  const sides = new Map<string, PinSide>();
  for (const pin of order) {
    let nearest: (typeof placed)[number] | null = null;
    let best = Infinity;
    for (const other of placed) {
      const d = Math.hypot(other.latitude - pin.latitude, other.longitude - pin.longitude);
      if (d < NEAR && d < best) {
        best = d;
        nearest = other;
      }
    }
    const side: PinSide = nearest?.side === 'right' ? 'left' : 'right';
    sides.set(pin.id, side);
    placed.push({ latitude: pin.latitude, longitude: pin.longitude, side });
  }
  return sides;
}

/** A pin on screen: its place in px and its label's width. */
export interface ScreenPin {
  id: string;
  x: number;
  y: number;
  width: number;
}

/** Distance from a pin label's edge to the centre of its dot, and the label height (px). */
export const PIN_DOT_INSET = 15;
export const PIN_HEIGHT = 44;

function labelBox(pin: ScreenPin, side: PinSide) {
  const left = side === 'right' ? pin.x - PIN_DOT_INSET : pin.x + PIN_DOT_INSET - pin.width;
  return {
    left,
    right: left + pin.width,
    top: pin.y - PIN_HEIGHT / 2,
    bottom: pin.y + PIN_HEIGHT / 2,
  };
}

function overlap(a: ReturnType<typeof labelBox>, b: ReturnType<typeof labelBox>): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Screen-space label layout: from top to bottom, each pin takes the side whose label overlaps
 * least with the labels already placed (right on a tie). Runs after every camera move, because a
 * tilted camera brings places that are far apart on the ground close together on screen.
 */
export function layoutPinSides(pins: ScreenPin[]): Map<string, PinSide> {
  const placed: ReturnType<typeof labelBox>[] = [];
  const sides = new Map<string, PinSide>();
  for (const pin of [...pins].sort((a, b) => a.y - b.y)) {
    const cost = (side: PinSide) =>
      placed.reduce((sum, box) => sum + overlap(labelBox(pin, side), box), 0);
    const side: PinSide = cost('left') < cost('right') ? 'left' : 'right';
    sides.set(pin.id, side);
    placed.push(labelBox(pin, side));
  }
  return sides;
}

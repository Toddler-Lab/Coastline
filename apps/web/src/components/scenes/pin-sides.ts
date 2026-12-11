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
/** The visible dot a folded pin keeps, with a little clearance (px). Labels must not cover it. */
const DOT_CLEAR = 16;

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

/** Where a pin's label goes: beside the dot on one side, or folded into the dot alone. */
export type PinPlacement = PinSide | 'dot';

/**
 * Screen-space label layout that never lets two labels cover each other. Pins are placed in
 * priority order (the chosen pin first, then top to bottom); each takes the side that overlaps the
 * placed labels and the other pins' dots least, and a pin that would still cover one folds into its
 * dot. A folded pin stays a 44 px button with its name as accessible text, and choosing it shows
 * its label. In a tight cluster most pins fold, which keeps every dot visible and tappable.
 */
export function layoutPinLabels(
  pins: ScreenPin[],
  selectedId: string | null = null,
): Map<string, PinPlacement> {
  const placed: ReturnType<typeof labelBox>[] = [];
  const placements = new Map<string, PinPlacement>();
  const order = [...pins].sort((a, b) => {
    if (a.id === selectedId) return -1;
    if (b.id === selectedId) return 1;
    return a.y - b.y;
  });
  const dot = (pin: ScreenPin) => ({
    left: pin.x - DOT_CLEAR / 2,
    right: pin.x + DOT_CLEAR / 2,
    top: pin.y - DOT_CLEAR / 2,
    bottom: pin.y + DOT_CLEAR / 2,
  });
  for (const pin of order) {
    const cost = (side: PinSide) => {
      const box = labelBox(pin, side);
      const labels = placed.reduce((sum, other) => sum + overlap(box, other), 0);
      const dots = pins.reduce(
        (sum, other) => (other.id === pin.id ? sum : sum + overlap(box, dot(other))),
        0,
      );
      return labels + dots;
    };
    const side: PinSide = cost('left') < cost('right') ? 'left' : 'right';
    if (pin.id !== selectedId && cost(side) > 0) {
      placements.set(pin.id, 'dot');
      continue;
    }
    placements.set(pin.id, side);
    placed.push(labelBox(pin, side));
  }
  return placements;
}

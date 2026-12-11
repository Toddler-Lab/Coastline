'use client';

import { useCallback, useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { useLite, useReducedMotion } from '@/lib/use-motion';

/** design.md §3.6: photo cards tilt up to 7° toward the pointer. */
export const MAX_TILT_DEG = 7;

/** Tilt angles for a pointer at (x, y) inside a box, each in [-max, max] degrees. */
export function tiltFor(
  x: number,
  y: number,
  width: number,
  height: number,
  max = MAX_TILT_DEG,
): { rotateX: number; rotateY: number } {
  if (width <= 0 || height <= 0) return { rotateX: 0, rotateY: 0 };
  const nx = Math.min(1, Math.max(0, x / width)) - 0.5;
  const ny = Math.min(1, Math.max(0, y / height)) - 0.5;
  const round = (n: number) => Math.round(n * 100) / 100 || 0;
  // Pointer right turns the card's right edge away (+Y); pointer low tilts the bottom away (-X).
  return { rotateX: round(-ny * 2 * max), rotateY: round(nx * 2 * max) };
}

/**
 * Pointer tilt for a photo card. Only with a fine pointer (mouse or pen), never in `lite` mode or
 * under reduced motion (apps/web/DESIGN.md). The angles go to `--tilt-x` / `--tilt-y` on the
 * element, which its CSS turns into a transform, so React does not re-render on every move.
 */
export function useTilt<T extends HTMLElement>(): {
  ref: RefObject<T | null>;
  onPointerMove: (event: PointerEvent<T>) => void;
  onPointerLeave: () => void;
} {
  const ref = useRef<T | null>(null);
  const lite = useLite();
  const reduced = useReducedMotion();
  const enabled = useRef(false);

  useEffect(() => {
    const fine = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;
    enabled.current = Boolean(fine) && !lite && !reduced;
    if (!enabled.current) ref.current?.style.removeProperty('--tilt-x');
    if (!enabled.current) ref.current?.style.removeProperty('--tilt-y');
  }, [lite, reduced]);

  const onPointerMove = useCallback((event: PointerEvent<T>) => {
    const el = ref.current;
    if (!el || !enabled.current || event.pointerType === 'touch') return;
    const box = el.getBoundingClientRect();
    const { rotateX, rotateY } = tiltFor(
      event.clientX - box.left,
      event.clientY - box.top,
      box.width,
      box.height,
    );
    el.style.setProperty('--tilt-x', `${rotateX}deg`);
    el.style.setProperty('--tilt-y', `${rotateY}deg`);
  }, []);

  const onPointerLeave = useCallback(() => {
    ref.current?.style.removeProperty('--tilt-x');
    ref.current?.style.removeProperty('--tilt-y');
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}

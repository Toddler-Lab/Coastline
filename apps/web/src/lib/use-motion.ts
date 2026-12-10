'use client';

import { useSyncExternalStore } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';

function subscribeReduced(onChange: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const query = window.matchMedia(REDUCED);
  query.addEventListener?.('change', onChange);
  return () => query.removeEventListener?.('change', onChange);
}

/** True when the visitor asked for reduced motion. Server render assumes motion is allowed. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => Boolean(window.matchMedia?.(REDUCED).matches),
    () => false,
  );
}

/** True when `html.lite` is set. */
export function useLite(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => document.documentElement.classList.contains('lite'),
    () => false,
  );
}

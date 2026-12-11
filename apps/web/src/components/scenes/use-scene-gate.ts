'use client';

import { useEffect, useState, type RefObject } from 'react';
import { useLite } from '@/lib/use-motion';

/**
 * - `waiting`: the scene may load later (before first paint, or not yet near the viewport).
 * - `ready`: load the WebGL scene now.
 * - `off`: never load it here (`lite` mode or no WebGL); show the photo or list instead.
 */
export type SceneState = 'waiting' | 'ready' | 'off';

/** True when the browser can create a WebGL context. */
export function webglAvailable(): boolean {
  if (typeof WebGLRenderingContext === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Runs `fn` once the browser has painted and is idle (falls back to a short timeout). */
function afterFirstPaint(fn: () => void): () => void {
  let idle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => {
    if (typeof window.requestIdleCallback === 'function') {
      idle = window.requestIdleCallback(fn, { timeout: 1500 });
    } else {
      timer = setTimeout(fn, 200);
    }
  });
  return () => {
    cancelAnimationFrame(frame);
    if (idle !== undefined) window.cancelIdleCallback?.(idle);
    if (timer !== undefined) clearTimeout(timer);
  };
}

/**
 * Decides when a WebGL scene loads (design.md §3.6 and §12): after first paint, once its
 * container is within `rootMargin` of the viewport, and never in `lite` mode or without WebGL.
 * Once `ready`, it stays ready.
 */
export function useSceneGate(
  ref: RefObject<HTMLElement | null>,
  { rootMargin = '200px' }: { rootMargin?: string } = {},
): SceneState {
  const lite = useLite();
  const [state, setState] = useState<SceneState>('waiting');

  useEffect(() => {
    if (lite || !webglAvailable()) {
      setState('off');
      return;
    }
    const el = ref.current;
    if (!el) return;

    let observer: IntersectionObserver | undefined;
    const cancelPaint = afterFirstPaint(() => {
      if (typeof IntersectionObserver === 'undefined') {
        setState('ready');
        return;
      }
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setState('ready');
            observer?.disconnect();
          }
        },
        { rootMargin },
      );
      observer.observe(el);
    });

    return () => {
      cancelPaint();
      observer?.disconnect();
    };
  }, [lite, ref, rootMargin]);

  return state;
}

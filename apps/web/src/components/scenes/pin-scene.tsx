'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { DestinationAccent } from '@coastline/api-contracts';
import { cn } from '@/lib/cn';
import { useReducedMotion } from '@/lib/use-motion';
import { useSceneGate, type SceneState } from './use-scene-gate';

export interface ScenePinData {
  id: string;
  label: string;
  detail?: string;
  accent?: DestinationAccent;
  latitude: number;
  longitude: number;
}

export type SceneView =
  { kind: 'bounds'; bounds: [[number, number], [number, number]] } | { kind: 'fit-pins' };

/** Camera padding in px for the scene's container (MapLibre `PaddingOptions`). */
export type SceneSafeArea = (container: HTMLElement) => {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export interface PinSceneProps {
  pins: ScenePinData[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Opening camera: framed on fixed bounds, or on the pins. */
  view: SceneView;
  /** Keeps the framed area clear of content laid over the scene; 72 px all round by default. */
  safeArea?: SceneSafeArea;
  /** Zoom used when the camera flies to a chosen pin. */
  focusZoom: number;
  /** Camera tilt for the overview, in degrees (55 by default). */
  pitch?: number;
  /** Drag, orbit and zoom (with cooperative gestures); off for a hero backdrop. */
  interactive: boolean;
  /** Accessible name for the map canvas. */
  label: string;
  reducedMotion: boolean;
}

const PinSceneInner = dynamic(() => import('./pin-scene-inner'), { ssr: false });

/**
 * A lazily loaded 3D terrain scene with pins (design.md §3.6). The gate keeps WebGL off until
 * after first paint and near the viewport, and off entirely in `lite` mode or without WebGL.
 * Until the scene has drawn, the layer is transparent and inert, so the fallback beneath shows.
 * `onStateChange` reports `off` so the caller can switch to its list.
 */
export function PinScene({
  className,
  onStateChange,
  ...props
}: Omit<PinSceneProps, 'reducedMotion'> & {
  className?: string;
  onStateChange?: (state: SceneState | 'shown') => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const gate = useSceneGate(ref);
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const state: SceneState = failed ? 'off' : gate;

  const status = shown ? 'shown' : state;
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  useEffect(() => {
    onStateChangeRef.current?.(status);
  }, [status]);

  return (
    <div
      ref={ref}
      data-scene-state={status}
      inert={!shown}
      aria-hidden={!shown}
      className={cn(
        'transition-opacity duration-[var(--t-slow)]',
        shown ? 'opacity-100' : 'opacity-0',
        className,
      )}
    >
      {state === 'ready' ? (
        <PinSceneInner
          {...props}
          reducedMotion={reducedMotion}
          onReady={() => setShown(true)}
          onFail={() => setFailed(true)}
        />
      ) : null}
    </div>
  );
}

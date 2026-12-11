'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LngLatBounds, Marker, NavigationControl, type Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { createSceneMap } from './create-scene-map';
import { ScenePin } from './scene-pin';
import type { PinSceneProps } from './pin-scene';

interface PinHost {
  id: string;
  el: HTMLElement;
}

type OverviewCamera = { center: [number, number]; zoom: number } | { bounds: LngLatBounds };

/** Camera angle for every pin scene: tilted so the terrain reads as 3D. */
const PITCH = 55;
const FOCUS_PITCH = 62;

/**
 * The WebGL part of a pin scene: terrain, pins and camera flights. Loaded lazily by `PinScene`
 * once the scene gate opens; never imported on the server.
 */
export default function PinSceneInner({
  pins,
  selectedId,
  onSelect,
  view,
  focusZoom,
  interactive,
  label,
  reducedMotion,
  onReady,
  onFail,
}: PinSceneProps & { onReady: () => void; onFail: () => void }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [hosts, setHosts] = useState<PinHost[]>([]);

  const callbacks = useRef({ onReady, onFail });
  callbacks.current = { onReady, onFail };

  // Pins are rebuilt only when the set of places changes, not on every parent render.
  const pinKey = pins.map((p) => `${p.id}@${p.latitude},${p.longitude}`).join('|');
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const viewRef = useRef(view);
  viewRef.current = view;

  const overview = (): OverviewCamera => {
    const v = viewRef.current;
    if (v.kind === 'center') return { center: v.center, zoom: v.zoom };
    const bounds = new LngLatBounds();
    for (const p of pinsRef.current) bounds.extend([p.longitude, p.latitude]);
    return { bounds };
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: MapLibreMap;
    try {
      const start = overview();
      map = createSceneMap({
        container,
        pitch: PITCH,
        bearing: -12,
        interactive,
        cooperativeGestures: interactive,
        exaggeration: 1.6,
        ...('bounds' in start
          ? { bounds: start.bounds, fitBoundsOptions: { padding: 72, maxZoom: 11.5 } }
          : { center: start.center, zoom: start.zoom }),
      });
    } catch {
      callbacks.current.onFail();
      return;
    }

    map.getCanvas().setAttribute('aria-label', label);
    if (interactive) {
      map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    }
    map.once('load', () => callbacks.current.onReady());

    const markers = pinsRef.current.map((p) => {
      const el = document.createElement('div');
      const marker = new Marker({ element: el, anchor: 'bottom' })
        .setLngLat([p.longitude, p.latitude])
        .addTo(map);
      return { id: p.id, el, marker };
    });
    setHosts(markers.map(({ id, el }) => ({ id, el })));
    mapRef.current = map;

    return () => {
      markers.forEach((m) => m.marker.remove());
      map.remove();
      mapRef.current = null;
      setHosts([]);
    };
    // `interactive` and `label` are fixed per scene; pins rebuild on `pinKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKey]);

  // Fly to the chosen pin, or back to the overview when the choice is cleared.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pin = pinsRef.current.find((p) => p.id === selectedId);
    if (pin) {
      const target = {
        center: [pin.longitude, pin.latitude] as [number, number],
        zoom: focusZoom,
        pitch: FOCUS_PITCH,
        bearing: -20,
      };
      if (reducedMotion) map.jumpTo(target);
      else map.flyTo({ ...target, duration: 2200, essential: false });
      return;
    }
    const start = overview();
    if ('bounds' in start) {
      map.fitBounds(start.bounds, {
        padding: 72,
        maxZoom: 11.5,
        pitch: PITCH,
        animate: !reducedMotion,
      });
    } else if (reducedMotion) {
      map.jumpTo({ ...start, pitch: PITCH, bearing: -12 });
    } else {
      map.flyTo({ ...start, pitch: PITCH, bearing: -12, duration: 1600 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, focusZoom, reducedMotion]);

  return (
    <>
      <div ref={containerRef} className="size-full" />
      {hosts.map((host) => {
        const pin = pins.find((p) => p.id === host.id);
        if (!pin) return null;
        return createPortal(
          <ScenePin
            label={pin.label}
            detail={pin.detail}
            accent={pin.accent}
            selected={pin.id === selectedId}
            onSelect={() => onSelect(pin.id)}
          />,
          host.el,
          host.id,
        );
      })}
    </>
  );
}

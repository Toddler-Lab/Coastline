'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LngLatBounds, Marker, NavigationControl, type Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { createSceneMap } from './create-scene-map';
import { ScenePin } from './scene-pin';
import { layoutPinLabels, pinSides, PIN_DOT_INSET, type PinPlacement } from './pin-sides';
import type { PinSceneProps, SceneSafeArea } from './pin-scene';

interface PinHost {
  id: string;
  el: HTMLElement;
}

/** A label's width before it has been measured: dot, gap, padding and roughly 8 px a character. */
function estimateLabelWidth(label: string, detail?: string): number {
  return 44 + (label.length + (detail ? detail.length + 1 : 0)) * 8;
}

/** Camera angle for every pin scene: tilted so the terrain reads as 3D. */
const DEFAULT_PITCH = 55;
/** Scene width (px) below which pins become dots. */
const COMPACT_BELOW = 640;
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
  safeArea,
  focusZoom,
  pitch = DEFAULT_PITCH,
  interactive,
  label,
  reducedMotion,
  onReady,
  onFail,
}: PinSceneProps & { onReady: () => void; onFail: () => void }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [hosts, setHosts] = useState<PinHost[]>([]);
  const hostsRef = useRef<PinHost[]>([]);
  hostsRef.current = hosts;
  const [sides, setSides] = useState<Map<string, PinPlacement>>(new Map());
  const relayoutRef = useRef<() => void>(() => {});
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const [compact, setCompact] = useState(false);

  const callbacks = useRef({ onReady, onFail });
  callbacks.current = { onReady, onFail };

  // Pins are rebuilt only when the set of places changes, not on every parent render.
  const pinKey = pins.map((p) => `${p.id}@${p.latitude},${p.longitude}`).join('|');
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const viewRef = useRef(view);
  viewRef.current = view;
  const safeAreaRef = useRef(safeArea);
  safeAreaRef.current = safeArea;

  /** The area to frame: fixed bounds, or every pin. */
  const overviewBounds = (): LngLatBounds => {
    const v = viewRef.current;
    if (v.kind === 'bounds') return new LngLatBounds(v.bounds[0], v.bounds[1]);
    const bounds = new LngLatBounds();
    for (const p of pinsRef.current) bounds.extend([p.longitude, p.latitude]);
    return bounds;
  };

  /** Camera padding that keeps pins out from under the page content laid over the scene. */
  const padding = (el: HTMLElement): ReturnType<SceneSafeArea> => {
    const area = safeAreaRef.current?.(el);
    return area ?? { top: 72, right: 72, bottom: 72, left: 72 };
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: MapLibreMap;
    try {
      map = createSceneMap({
        container,
        pitch,
        bearing: -12,
        interactive,
        cooperativeGestures: interactive,
        exaggeration: 1.6,
        bounds: overviewBounds(),
        fitBoundsOptions: { padding: padding(container), maxZoom: 11.5 },
      });
    } catch {
      callbacks.current.onFail();
      return;
    }

    map.getCanvas().setAttribute('aria-label', label);
    if (interactive) {
      map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    }
    // Each marker is a zero-size point on the place; its label is laid out beside it in CSS.
    const markers = pinsRef.current.map((p) => {
      const el = document.createElement('div');
      el.style.width = '0';
      el.style.height = '0';
      const marker = new Marker({ element: el, anchor: 'center' })
        .setLngLat([p.longitude, p.latitude])
        .addTo(map);
      return { id: p.id, el, marker };
    });
    setHosts(markers.map(({ id, el }) => ({ id, el })));
    setSides(pinSides(pinsRef.current));

    // Full label widths, kept while a pin is folded into its dot (a dot measures 44 px).
    const labelWidths = new Map<string, number>();
    // After every camera move, put each label on the side where it covers its neighbours least,
    // and fold the ones that would still cover a neighbour into dots.
    const relayout = () => {
      const screen = markers.map(({ id, el }) => {
        const p = pinsRef.current.find((pin) => pin.id === id)!;
        const point = map.project([p.longitude, p.latitude]);
        const label = el.querySelector<HTMLElement>('button[data-pin="label"]');
        if (label) labelWidths.set(id, label.offsetWidth);
        const width = labelWidths.get(id) ?? estimateLabelWidth(p.label, p.detail);
        return { id, x: point.x, y: point.y, width };
      });
      const next = layoutPinLabels(screen, selectedRef.current);
      setSides((prev) => ([...next].every(([id, side]) => prev.get(id) === side) ? prev : next));
    };
    // Narrow scenes show dot pins (see ScenePin `compact`).
    const fit = () => setCompact(container.clientWidth < COMPACT_BELOW);
    fit();
    map.on('resize', fit);
    map.once('load', () => {
      relayout();
      callbacks.current.onReady();
    });
    map.on('moveend', relayout);
    relayoutRef.current = relayout;
    mapRef.current = map;

    return () => {
      markers.forEach((m) => m.marker.remove());
      map.remove();
      mapRef.current = null;
      relayoutRef.current = () => {};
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
      // Reserve the chosen pin's label on the right, so the whole label lands in the clear area.
      const pad = { ...padding(map.getContainer()) };
      const button = hostsRef.current.find((h) => h.id === pin.id)?.el.querySelector('button');
      const reserve = Math.max(0, (button?.offsetWidth ?? 0) - PIN_DOT_INSET);
      pad.right = Math.min(pad.right + reserve, map.getContainer().clientWidth - pad.left - 48);
      if (reducedMotion) map.jumpTo({ ...target, padding: pad });
      else map.flyTo({ ...target, padding: pad, duration: 2200, essential: false });
      return;
    }
    map.fitBounds(overviewBounds(), {
      padding: padding(map.getContainer()),
      maxZoom: 11.5,
      pitch,
      bearing: -12,
      animate: !reducedMotion,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, focusZoom, reducedMotion]);

  // The chosen pin draws above its neighbours and always shows its label.
  useEffect(() => {
    for (const host of hosts) host.el.style.zIndex = host.id === selectedId ? '2' : '';
    relayoutRef.current();
  }, [hosts, selectedId]);

  return (
    <>
      <div ref={containerRef} className="size-full" />
      {hosts.map((host) => {
        const pin = pins.find((p) => p.id === host.id);
        if (!pin) return null;
        const placement = sides.get(host.id);
        return createPortal(
          <ScenePin
            label={pin.label}
            detail={pin.detail}
            accent={pin.accent}
            side={placement === 'left' ? 'left' : 'right'}
            compact={compact || placement === 'dot'}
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

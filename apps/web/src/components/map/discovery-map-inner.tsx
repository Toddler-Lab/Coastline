'use client';

import { useEffect, useRef } from 'react';
import { Map, Marker, NavigationControl, LngLatBounds, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { DiscoveryPin } from './discovery-map';

export default function DiscoveryMapInner({
  items,
  label,
}: {
  items: DiscoveryPin[];
  label: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!container.current || !items.length) return;
    setWorkerUrl('/maplibre-gl-worker.mjs');
    const map = new Map({
      container: container.current,
      center: [items[0].longitude, items[0].latitude],
      zoom: 12,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
      },
    });
    map.addControl(new NavigationControl());
    const bounds = new LngLatBounds();
    items.forEach((p) => {
      const link = document.createElement('a');
      link.href = p.href;
      link.textContent = '●';
      link.title = p.title;
      link.setAttribute('aria-label', p.title);
      link.className =
        'rounded-full border-2 border-action-fg bg-action-bg px-2 text-xl text-action-fg shadow-md';
      new Marker({ element: link }).setLngLat([p.longitude, p.latitude]).addTo(map);
      bounds.extend([p.longitude, p.latitude]);
    });
    if (items.length > 1) map.fitBounds(bounds, { padding: 55, maxZoom: 14, duration: 0 });
    return () => map.remove();
  }, [items]);
  return (
    <div
      ref={container}
      role="region"
      aria-label={label}
      className="h-96 w-full overflow-hidden rounded-2xl border border-line bg-surface-alt"
    />
  );
}

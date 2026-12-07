'use client';

import dynamic from 'next/dynamic';
export interface DiscoveryPin {
  id: string;
  title: string;
  latitude: number;
  longitude: number;
  href: string;
}
const InteractiveMap = dynamic(() => import('./discovery-map-inner'), {
  ssr: false,
  loading: () => <div className="h-80 animate-pulse rounded-2xl bg-surface-alt" />,
});
export function DiscoveryMap({ items, label }: { items: DiscoveryPin[]; label: string }) {
  return (
    <div className="space-y-3">
      <InteractiveMap items={items} label={label} />
      <ul className="flex flex-wrap gap-3" aria-label={label}>
        {items.map((p) => (
          <li key={p.id}>
            <a className="text-sm font-semibold text-primary underline" href={p.href}>
              {p.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

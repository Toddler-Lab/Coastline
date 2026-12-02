'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LocateFixed, MapPin, Navigation } from '@/components/ui/icons';
import type { ListingType, NearbyItemDto } from '@coastline/api-contracts';
import { clientApi } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { EmptyState } from '@/components/ui/feedback-states';

const TYPE_OPTIONS: Array<{ label: string; value: ListingType | '' }> = [
  { label: 'All nearby', value: '' },
  { label: 'Facilities', value: 'FACILITY' },
  { label: 'Stays', value: 'STAY' },
  { label: 'Dining', value: 'DINING' },
  { label: 'Sunbeds', value: 'SUNBED' },
  { label: 'Activities', value: 'ACTIVITY' },
];

export function NearbyExplorer({
  initialItems,
  defaultLat,
  defaultLng,
  placeLabel,
}: {
  initialItems: NearbyItemDto[];
  defaultLat: number;
  defaultLng: number;
  placeLabel: string;
}) {
  const [items, setItems] = useState<NearbyItemDto[]>(initialItems);
  const [coords, setCoords] = useState({ lat: defaultLat, lng: defaultLng, label: placeLabel });
  const [selectedType, setSelectedType] = useState<ListingType | ''>('');
  const [loading, setLoading] = useState(false);

  async function refresh(lat: number, lng: number, type: ListingType | '', label: string) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
        radius: '5000',
      });
      if (type) params.set('type', type);
      const data = await clientApi<NearbyItemDto[]>(`/nearby?${params.toString()}`);
      setItems(data);
      setCoords({ lat, lng, label });
    } finally {
      setLoading(false);
    }
  }

  function handleLocate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      void refresh(
        pos.coords.latitude,
        pos.coords.longitude,
        selectedType,
        'Your current location',
      );
    });
  }

  return (
    <div className="space-y-6">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-2.5 text-sm">
          <MapPin className="size-4 text-primary" aria-hidden />
          <span className="text-muted">
            Showing within <strong className="text-fg">5 km</strong> of{' '}
            <strong className="text-fg">{coords.label}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={handleLocate}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-primary/50 hover:text-primary"
        >
          <LocateFixed className="size-3.5" aria-hidden />
          Use my location
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter nearby by type">
        {TYPE_OPTIONS.map((opt) => {
          const active = selectedType === opt.value;
          return (
            <button
              key={opt.label}
              type="button"
              onClick={() => {
                setSelectedType(opt.value);
                void refresh(coords.lat, coords.lng, opt.value, coords.label);
              }}
              aria-pressed={active}
              className={
                active
                  ? 'rounded-full bg-action-bg px-3.5 py-1.5 text-xs font-semibold text-action-fg'
                  : 'glass-tile rounded-full px-3.5 py-1.5 text-xs font-semibold text-muted hover:text-fg'
              }
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="text-sm text-muted">Updating nearby places…</p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Navigation}
          title="Nothing listed within 5 km"
          body="Try clearing the category filter or switching to a different destination."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/l/${item.slug}`}
                className="glass-card group flex h-full flex-col justify-between rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                      {item.type}
                    </span>
                    <span className="text-xs font-semibold text-muted">
                      {item.distanceMeters < 1000
                        ? `${item.distanceMeters} m`
                        : `${(item.distanceMeters / 1000).toFixed(1)} km`}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-base font-bold text-fg group-hover:text-primary">
                    {item.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{item.summary}</p>
                </div>
                {item.fromPriceMinor > 0 ? (
                  <p className="mt-3 text-xs font-bold text-fg">
                    From {formatMoney(item.fromPriceMinor, item.currency)}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

'use client';
import { NavLink } from '@/components/ui/progress-line';

import { useState } from 'react';
import { LocateFixed, MapPin, Navigation } from '@/components/ui/icons';
import type { ListingType, NearbyItemDto } from '@coastline/api-contracts';
import { clientApi } from '@/lib/api';
import { formatDistance, formatMoney } from '@/lib/format';
import { listingTypeLabel } from '@/lib/i18n';
import { EmptyState } from '@/components/ui/feedback-states';
import { useLanguage } from './language';

const TYPE_OPTIONS: Array<{ label: string; labelBn: string; value: ListingType | '' }> = [
  { label: 'All nearby', labelBn: 'কাছের সব', value: '' },
  { label: 'Facilities', labelBn: 'সুবিধা', value: 'FACILITY' },
  { label: 'Stays', labelBn: 'থাকার জায়গা', value: 'STAY' },
  { label: 'Dining', labelBn: 'খাবার', value: 'DINING' },
  { label: 'Sunbeds', labelBn: 'সানবেড', value: 'SUNBED' },
  { label: 'Activities', labelBn: 'অ্যাক্টিভিটি', value: 'ACTIVITY' },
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
  const { lang, t, m } = useLanguage();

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
        t('Your current location', 'আপনার বর্তমান অবস্থান'),
      );
    });
  }

  return (
    <div className="space-y-6">
      <div className="bg-surface shadow-1 ring-1 ring-line flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-2.5 text-sm">
          <MapPin className="size-4 text-primary" aria-hidden />
          <span className="text-muted">
            {lang === 'bn' ? (
              <>
                <strong className="text-fg">{coords.label}</strong> থেকে{' '}
                <strong className="text-fg">৫ কিমি</strong>-এর মধ্যে
              </>
            ) : (
              <>
                Showing within <strong className="text-fg">5 km</strong> of{' '}
                <strong className="text-fg">{coords.label}</strong>
              </>
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLocate}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-primary/50 hover:text-primary"
        >
          <LocateFixed className="size-3.5" aria-hidden />
          {t('Use my location', 'আমার অবস্থান ব্যবহার করুন')}
        </button>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={t('Filter nearby by type', 'ধরন অনুযায়ী ফিল্টার')}
      >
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
                  : 'bg-surface-alt rounded-full px-3.5 py-1.5 text-xs font-semibold text-muted hover:text-fg'
              }
            >
              {lang === 'bn' ? opt.labelBn : opt.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="text-sm text-muted">
          {t('Updating nearby places…', 'কাছের জায়গা হালনাগাদ হচ্ছে…')}
        </p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Navigation}
          title={t('Nothing listed within 5 km', '৫ কিমির মধ্যে কিছু তালিকাভুক্ত নেই')}
          body={t(
            'Try clearing the category filter or switching to a different destination.',
            'ফিল্টার সরিয়ে বা অন্য গন্তব্য বেছে আবার চেষ্টা করুন।',
          )}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.id}>
              <NavLink
                href={`/l/${item.slug}`}
                className="bg-surface shadow-1 ring-1 ring-line group flex h-full flex-col justify-between rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                      {listingTypeLabel(item.type, lang)}
                    </span>
                    <span className="text-xs font-semibold text-muted">
                      {formatDistance(item.distanceMeters, lang)}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-base font-bold text-fg group-hover:text-primary">
                    {lang === 'bn' && item.titleBn ? item.titleBn : item.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{item.summary}</p>
                </div>
                {item.fromPriceMinor > 0 ? (
                  <p className="mt-3 text-xs font-bold text-fg">
                    {m('listing.from', {
                      price: formatMoney(item.fromPriceMinor, item.currency, lang),
                    })}
                  </p>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

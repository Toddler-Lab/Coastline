'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import type { RealMapPlace } from './tour-planner-map-inner';

export interface PlannerSearchComboboxProps {
  query: string;
  onQueryChange: (q: string) => void;
  results: RealMapPlace[];
  searching: boolean;
  onSelectPlace: (p: RealMapPlace) => void;
  compact?: boolean;
}

/**
 * Accessible place search combobox with keyboard navigation and Bangla parity
 * for selecting Coastline listings and OpenStreetMap places.
 */
export function PlannerSearchCombobox({
  query,
  onQueryChange,
  results,
  searching,
  onSelectPlace,
  compact = false,
}: PlannerSearchComboboxProps) {
  const { lang, t } = useLanguage();
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const containerRef = useRef<HTMLDivElement>(null);

  const [dismissed, setDismissed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmedQuery = query.trim();
  const showEmpty = trimmedQuery.length >= 2 && !searching && results.length === 0;
  const hasPopupContent = searching || results.length > 0 || showEmpty;
  const isOpen = !dismissed && trimmedQuery.length >= 2 && hasPopupContent;

  useEffect(() => {
    setDismissed(false);
    setActiveIndex(-1);
  }, [query]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setDismissed(true);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const activeOptionId = useMemo(() => {
    if (!isOpen || activeIndex < 0 || activeIndex >= results.length) return undefined;
    return `${baseId}-option-${activeIndex}`;
  }, [activeIndex, baseId, isOpen, results.length]);

  function handleSelect(place: RealMapPlace) {
    setDismissed(true);
    setActiveIndex(-1);
    onSelectPlace(place);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      if (isOpen) {
        event.preventDefault();
        setDismissed(true);
        setActiveIndex(-1);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      if (results.length === 0) return;
      event.preventDefault();
      setDismissed(false);
      setActiveIndex((prev) => (prev + 1 < results.length ? prev + 1 : 0));
      return;
    }

    if (event.key === 'ArrowUp') {
      if (results.length === 0) return;
      event.preventDefault();
      setDismissed(false);
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
      return;
    }

    if (event.key === 'Enter' && isOpen && activeIndex >= 0 && results[activeIndex]) {
      event.preventDefault();
      handleSelect(results[activeIndex]);
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <div
        className={
          'flex items-center gap-2 rounded-xl border border-line bg-surface px-3 shadow-[var(--sh-2)] focus-within:border-primary ' +
          (compact ? 'min-h-11' : 'min-h-12')
        }
      >
        <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        <input
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-label={t('Search places or landmarks', 'জায়গা বা ল্যান্ডমার্ক খুঁজুন')}
          placeholder={t(
            'Search beach, hotel, cafe, landmark...',
            'সৈকত, হোটেল, ক্যাফে বা ল্যান্ডমার্ক খুঁজুন...',
          )}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={() => {
            if (trimmedQuery.length >= 2) setDismissed(false);
          }}
          onKeyDown={handleKeyDown}
          className="min-h-11 w-full bg-transparent text-body-sm text-ink placeholder:text-muted focus:outline-none"
        />
        {searching && (
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin text-primary"
            aria-label={t('Searching', 'খোঁজা হচ্ছে')}
          />
        )}
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onQueryChange('');
              setActiveIndex(-1);
              setDismissed(false);
            }}
            aria-label={t('Clear search', 'খোঁজা মুছুন')}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-alt hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={t('Matching places', 'মিলে যাওয়া জায়গা')}
          className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-[var(--sh-2)]"
        >
          {searching ? (
            <div className="px-3 py-3 text-body-sm text-muted">
              {t('Searching places...', 'জায়গা খোঁজা হচ্ছে...')}
            </div>
          ) : showEmpty ? (
            <div className="px-3 py-3 text-body-sm text-muted">
              {t(
                'No matching places found — try a nearby town or click the map',
                'মিল পাওয়া যায়নি — কাছের শহর খুঁজুন বা ম্যাপে ক্লিক করুন',
              )}
            </div>
          ) : (
            results.map((place, index) => {
              const selected = index === activeIndex;
              const isCoastline =
                place.sourceName === 'Coastline' || Boolean(place.listingPublicId);
              const displayName = lang === 'bn' && place.nameBn ? place.nameBn : place.name;

              return (
                <button
                  key={place.id}
                  id={`${baseId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => handleSelect(place)}
                  className={
                    'flex min-h-11 w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ' +
                    (selected ? 'bg-primary-soft text-ink' : 'hover:bg-surface-alt text-ink')
                  }
                >
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-body-sm font-semibold text-ink">
                        {displayName}
                      </span>
                      {isCoastline && (
                        <span className="inline-flex shrink-0 items-center rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary-ink">
                          {t('On Coastline', 'কোস্টলাইনে তালিকাভুক্ত')}
                        </span>
                      )}
                    </div>
                    {place.subtitle && (
                      <p className="truncate text-body-sm text-muted">{place.subtitle}</p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

'use client';

import Link from 'next/link';
import { ExternalLink, MapPin, Plus, Star, X } from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { localizeDigits } from '@/lib/format';
import { formatPlannerPrice } from './planner-format';
import { withPlannerReturnQuery } from './planner-session';
import type { RealMapPlace } from './tour-planner-map-inner';

export interface PlannerPlaceCardProps {
  place: RealMapPlace;
  hasOrigin: boolean;
  hasDestination: boolean;
  checkpointCount: number;
  maxCheckpoints?: number;
  alreadyInRoute: boolean;
  onSetOrigin: (p: RealMapPlace) => void;
  onSetDestination: (p: RealMapPlace) => void;
  onAddCheckpoint: (p: RealMapPlace) => void;
  onClose: () => void;
}

/**
 * Solid-surface detail card for a selected map or search place, omitting any
 * missing price/rating/photo fields and never rendering raw coordinates.
 */
export function PlannerPlaceCard({
  place,
  hasOrigin,
  hasDestination,
  checkpointCount,
  maxCheckpoints = 10,
  alreadyInRoute,
  onSetOrigin,
  onSetDestination,
  onAddCheckpoint,
  onClose,
}: PlannerPlaceCardProps) {
  const { lang, t } = useLanguage();

  const displayName = lang === 'bn' && place.nameBn ? place.nameBn : place.name;
  const isCoastlineListing =
    place.kind === 'COASTLINE_LISTING' ||
    Boolean(place.listingPublicId) ||
    Boolean(place.bookHref);
  const isCoastline = place.sourceName === 'Coastline' || isCoastlineListing;
  const formattedPrice = formatPlannerPrice(place.fromPriceMinor, place.currency, lang);
  const hasRating =
    typeof place.ratingAvg === 'number' &&
    Number.isFinite(place.ratingAvg) &&
    place.ratingAvg > 0;
  const hasRatingCount =
    typeof place.ratingCount === 'number' &&
    Number.isFinite(place.ratingCount) &&
    place.ratingCount > 0;
  const bookHref =
    isCoastlineListing && place.bookHref ? withPlannerReturnQuery(place.bookHref) : null;

  const atMaxCheckpoints = checkpointCount >= maxCheckpoints;
  const primaryMode: 'origin' | 'destination' | 'checkpoint' = !hasOrigin
    ? 'origin'
    : !hasDestination
      ? 'destination'
      : 'checkpoint';

  const primaryLabel =
    primaryMode === 'origin'
      ? t('Set as Start (A)', 'শুরু (A) করুন')
      : primaryMode === 'destination'
        ? t('Set as End (B)', 'গন্তব্য (B) করুন')
        : t('Add stop', 'স্টপ যোগ করুন');

  const primaryDisabled =
    alreadyInRoute || (primaryMode === 'checkpoint' && atMaxCheckpoints);

  function handlePrimaryClick() {
    if (primaryMode === 'origin') {
      onSetOrigin(place);
    } else if (primaryMode === 'destination') {
      onSetDestination(place);
    } else {
      onAddCheckpoint(place);
    }
  }

  return (
    <section
      aria-label={displayName}
      className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--sh-2)]"
    >
      <div className="flex items-start gap-3">
        {place.imageUrl ? (
          <img
            src={place.imageUrl}
            alt={displayName}
            className="h-16 w-16 shrink-0 rounded-xl border border-line object-cover"
          />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-primary">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-semibold leading-snug text-ink">
                {displayName}
              </h3>
              {place.subtitle && (
                <p className="mt-0.5 text-body-sm text-muted">{place.subtitle}</p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('Close place details', 'জায়গার তথ্য বন্ধ করুন')}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-surface-alt hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {isCoastline && (
              <span className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-medium text-primary-ink">
                {t('On Coastline', 'কোস্টলাইনে তালিকাভুক্ত')}
              </span>
            )}

            {hasRating && (
              <span className="inline-flex items-center gap-1 text-body-sm font-medium text-ink">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                <span>{localizeDigits(place.ratingAvg!.toFixed(1), lang)}</span>
                {hasRatingCount && (
                  <span className="text-muted">
                    ({localizeDigits(place.ratingCount!, lang)})
                  </span>
                )}
              </span>
            )}

            {formattedPrice && (
              <span className="text-body-sm font-semibold text-ink">
                {t('From', 'শুরু')} {formattedPrice}
              </span>
            )}
          </div>
        </div>
      </div>

      {alreadyInRoute && (
        <p className="mt-3 text-body-sm font-medium text-muted">
          {t('Already in route', 'রুটে যোগ করা আছে')}
        </p>
      )}

      {!alreadyInRoute && primaryMode === 'checkpoint' && atMaxCheckpoints && (
        <p className="mt-3 text-body-sm font-medium text-muted">
          {t(
            `Maximum ${maxCheckpoints} stops reached`,
            `সর্বোচ্চ ${localizeDigits(maxCheckpoints, lang)}টি স্টপ যোগ করা হয়েছে`,
          )}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handlePrimaryClick}
          disabled={primaryDisabled}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-body-sm font-semibold text-on-primary transition-colors hover:bg-primary-press disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{primaryLabel}</span>
        </button>

        {bookHref && (
          <Link
            href={bookHref}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-body-sm font-semibold text-ink transition-colors hover:bg-surface-alt"
          >
            <span>{t('Book', 'বুক করুন')}</span>
            <ExternalLink className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          </Link>
        )}

        {primaryMode !== 'origin' && (
          <button
            type="button"
            onClick={() => onSetOrigin(place)}
            disabled={alreadyInRoute}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3 py-2 text-body-sm font-medium text-ink transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('Set as Start (A)', 'শুরু (A) করুন')}
          </button>
        )}

        {primaryMode !== 'destination' && (
          <button
            type="button"
            onClick={() => onSetDestination(place)}
            disabled={alreadyInRoute}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3 py-2 text-body-sm font-medium text-ink transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('Set as End (B)', 'গন্তব্য (B) করুন')}
          </button>
        )}

        {primaryMode !== 'checkpoint' && (
          <button
            type="button"
            onClick={() => onAddCheckpoint(place)}
            disabled={alreadyInRoute || atMaxCheckpoints}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3 py-2 text-body-sm font-medium text-ink transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('Add stop', 'স্টপ যোগ করুন')}
          </button>
        )}
      </div>
    </section>
  );
}

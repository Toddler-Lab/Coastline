'use client';

import Link from 'next/link';
import type { TourStopCandidateDto, TourStopCategory } from '@coastline/api-contracts';
import { Check, ExternalLink, Plus } from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { localizeDigits } from '@/lib/format';
import { formatPlannerDistance } from './planner-format';
import { withPlannerReturnQuery } from './planner-session';

export interface PlannerAlongRouteListProps {
  candidates: TourStopCandidateDto[];
  filter: 'ALL' | TourStopCategory;
  onFilterChange: (f: 'ALL' | TourStopCategory) => void;
  alreadyAddedIds: Set<string>;
  checkpointCount: number;
  maxCheckpoints?: number;
  onSelectCandidate: (c: TourStopCandidateDto) => void;
  onAddCandidate: (c: TourStopCandidateDto) => void;
  onHoverStop: (id: string | null) => void;
}

const FILTER_OPTIONS: Array<{
  key: 'ALL' | TourStopCategory;
  labelEn: string;
  labelBn: string;
}> = [
  { key: 'ALL', labelEn: 'All Stops', labelBn: 'সব জায়গা' },
  { key: 'FOOD', labelEn: 'Food & Cafes', labelBn: 'খাবার ও ক্যাফে' },
  { key: 'TOURIST_SPOT', labelEn: 'Tourist Spots', labelBn: 'দর্শনীয় স্থান' },
  { key: 'NATURE', labelEn: 'Parks & Nature', labelBn: 'পার্ক ও প্রকৃতি' },
  { key: 'VIEWPOINT', labelEn: 'Viewpoints', labelBn: 'ভিউপয়েন্ট' },
  { key: 'CULTURE', labelEn: 'Culture', labelBn: 'সংস্কৃতি' },
  { key: 'FACILITY', labelEn: 'Facilities', labelBn: 'সুবিধাসমূহ' },
];

/**
 * Filterable list of places discovered along the active route using semantic
 * button rows, separate Coastline Book links, and 44px mobile tap targets.
 */
export function PlannerAlongRouteList({
  candidates,
  filter,
  onFilterChange,
  alreadyAddedIds,
  checkpointCount,
  maxCheckpoints = 10,
  onSelectCandidate,
  onAddCandidate,
  onHoverStop,
}: PlannerAlongRouteListProps) {
  const { lang, t } = useLanguage();

  const filtered =
    filter === 'ALL' ? candidates : candidates.filter((c) => c.category === filter);
  const atMaxCheckpoints = checkpointCount >= maxCheckpoints;

  return (
    <section
      aria-label={t('Stops along route', 'রুটের পাশের জায়গা')}
      className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[var(--sh-2)]"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-ink">
          {t('Stops along route', 'রুটের পাশের জায়গা')}
        </h3>
        <span className="whitespace-nowrap rounded-full bg-surface-alt px-2.5 py-0.5 text-body-sm font-medium text-muted">
          {localizeDigits(filtered.length, lang)}{' '}
          {filtered.length === 1 ? t('place', 'টি জায়গা') : t('places', 'টি জায়গা')}
        </span>
      </div>

      <div
        role="group"
        aria-label={t('Filter stops by category', 'বিভাগ অনুযায়ী জায়গা ফিল্টার করুন')}
        className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
      >
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              aria-pressed={active}
              onClick={() => onFilterChange(opt.key)}
              className={
                'inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-body-sm font-medium transition-colors ' +
                (active
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-line bg-surface-alt text-ink hover:bg-primary-soft')
              }
            >
              {t(opt.labelEn, opt.labelBn)}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="py-2 text-body-sm text-muted">
          {t(
            'No matching stops found along this route.',
            'এই রুটের পাশে কোনো জায়গা পাওয়া যায়নি।',
          )}
        </p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((candidate) => {
            const displayName =
              lang === 'bn' && candidate.nameBn ? candidate.nameBn : candidate.name;
            const isCoastline = candidate.kind === 'COASTLINE_LISTING';
            const isAdded = alreadyAddedIds.has(candidate.candidateId);
            const distanceLabel = formatPlannerDistance(
              candidate.distanceFromRouteMeters,
              lang,
            );
            const rawBookHref =
              candidate.source.url ??
              (candidate.listingPublicId ? `/listings/${candidate.listingPublicId}` : null);
            const bookHref =
              isCoastline && rawBookHref ? withPlannerReturnQuery(rawBookHref) : null;

            return (
              <li
                key={candidate.candidateId}
                onMouseEnter={() => onHoverStop(candidate.candidateId)}
                onMouseLeave={() => onHoverStop(null)}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-alt p-2"
              >
                <button
                  type="button"
                  onClick={() => onSelectCandidate(candidate)}
                  className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-lg px-2 py-1 text-left hover:bg-surface"
                >
                  <span className="w-full truncate text-body-sm font-semibold text-ink">
                    {displayName}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-2 text-body-sm text-muted">
                    {isCoastline && (
                      <span className="inline-flex items-center rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary-ink">
                        {t('On Coastline', 'কোস্টলাইনে তালিকাভুক্ত')}
                      </span>
                    )}
                    {distanceLabel && (
                      <span className="whitespace-nowrap">{distanceLabel}</span>
                    )}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  {bookHref && (
                    <Link
                      href={bookHref}
                      className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-line bg-surface px-3 text-body-sm font-semibold text-ink hover:bg-primary-soft"
                    >
                      <span>{t('Book', 'বুক করুন')}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => onAddCandidate(candidate)}
                    disabled={isAdded || atMaxCheckpoints}
                    aria-label={
                      isAdded
                        ? t(`${candidate.name} already added`, `${displayName} যোগ করা আছে`)
                        : t(`Add ${candidate.name} to route`, `${displayName} রুটে যোগ করুন`)
                    }
                    className={
                      'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-body-sm font-semibold transition-colors ' +
                      (isAdded
                        ? 'border-line bg-surface text-muted'
                        : 'border-primary bg-primary text-on-primary hover:bg-primary-press disabled:cursor-not-allowed disabled:opacity-50')
                    }
                  >
                    {isAdded ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

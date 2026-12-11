'use client';

import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { NavLink } from '@/components/ui/progress-line';
import { ArrowRight } from '@/components/ui/icons';
import { DestinationCard } from '@/components/cards/place-card';

/**
 * "Where to next" (design.md §7.1): a rail of destination photo cards with tilt and press. Each
 * card's photo morphs into the destination's hero (WP-47). It scrolls sideways on phones and wraps
 * into a grid on wider screens; "All" opens the destinations page.
 */
export function DestinationsSection({
  lang = 'en',
  destinations = [],
  variant = 'rail',
}: {
  lang?: 'en' | 'bn';
  destinations?: DestinationSummaryDto[];
  /** `rail` on Explore (with an All link); `page` on /destinations (a grid, no link). */
  variant?: 'rail' | 'page';
}) {
  const rail = variant === 'rail';
  const title = rail
    ? lang === 'bn'
      ? 'এরপর কোথায়?'
      : 'Where to next'
    : lang === 'bn'
      ? 'সব গন্তব্য'
      : 'All destinations';
  return (
    <section className="px-5 py-8 sm:px-8 sm:py-10" id="destinations" aria-label={title}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-caption font-semibold text-primary">
            {lang === 'bn' ? 'বাংলাদেশের গন্তব্য' : 'Destinations of Bangladesh'}
          </p>
          <h2 className="mt-1 text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]">
            {title}
          </h2>
        </div>
        {rail ? (
          <NavLink
            href="/destinations"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-label text-primary underline-offset-4 hover:underline"
          >
            {lang === 'bn' ? 'সব' : 'All'}
            <ArrowRight aria-hidden className="size-4" />
          </NavLink>
        ) : null}
      </div>

      {destinations.length ? (
        <ul
          className={
            rail
              ? 'bleed-row flex snap-x gap-4 overflow-x-auto pb-2 scrollbar-none sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3 xl:grid-cols-5'
              : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
          }
        >
          {destinations.map((d) => (
            <li
              key={d.slug}
              className={
                rail
                  ? 'w-[72vw] max-w-[300px] shrink-0 snap-start sm:w-auto sm:max-w-none'
                  : undefined
              }
            >
              <DestinationCard destination={d} lang={lang} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">
          {lang === 'bn'
            ? 'গন্তব্য লোড করা যায়নি। আবার চেষ্টা করুন।'
            : 'No destinations are available. Please try again.'}
        </p>
      )}
    </section>
  );
}

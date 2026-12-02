import type { Metadata } from 'next';
import Link from 'next/link';
import { Building2, ChevronRight, Compass, MapPin, Search, Store } from '@/components/ui/icons';
import { getViewer } from '@/lib/session';
import {
  currentDestinationSlug,
  loadDestination,
  loadDestinations,
  loadInventory,
  loadSearch,
} from '@/lib/places-server';
import { buildSearchIndex } from '@/lib/search';
import { formatMoney } from '@/lib/format';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { SearchField } from '@/components/patterns/search-field';

export const metadata: Metadata = { title: 'Search' };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  const viewer = await getViewer();

  const { destinations, offline: destOffline } = await loadDestinations(viewer.userId);
  const slug = await currentDestinationSlug(destinations);
  const [current, inventory, searchRes] = await Promise.all([
    slug ? loadDestination(slug, viewer.userId).catch(() => null) : Promise.resolve(null),
    slug
      ? loadInventory(viewer.userId, slug)
      : Promise.resolve({ spots: [], hotels: [], venues: [], failed: [], offline: destOffline }),
    loadSearch(q, viewer.userId),
  ]);

  const index = buildSearchIndex(destinations, current, inventory);
  const data = searchRes.results;
  const offline = destOffline || searchRes.offline;

  const totalMatches = data
    ? data.destinations.length +
      data.spots.length +
      data.listings.length +
      data.providers.length
    : 0;

  return (
    <div className="page max-w-3xl">
      <PageHeader title="Search" backHref="/" backLabel="Back to Explore" className="lg:pt-6" />
      <SearchField index={index} defaultValue={q} />
      <div className="mt-6">
        {offline ? (
          <ErrorState
            message="Search could not reach Coastline's booking service. Try again in a moment."
            retryHref={`/search?q=${encodeURIComponent(q)}`}
          />
        ) : !q ? (
          <div className="space-y-6">
            <EmptyState
              icon={Search}
              title="Discover destinations, stays & experiences"
              body="Search across Bangladesh — find hotels, dining venues, sunbeds, boats, tours, and scenic spots."
            />
            <div className="glass-card rounded-2xl p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                Popular Searches
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  "Cox's Bazar",
                  'Bandarban',
                  'Sundarbans',
                  'Laboni Beach',
                  'Ratargul Swamp Forest',
                  'Kaptai Lake',
                  'Seafood',
                  'Kayak',
                ].map((term) => (
                  <Link
                    key={term}
                    href={`/search?q=${encodeURIComponent(term)}`}
                    className="glass-tile rounded-full px-3.5 py-1.5 text-xs font-semibold text-fg transition-colors hover:bg-action-bg hover:text-action-fg"
                  >
                    {term}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : totalMatches === 0 || !data ? (
          <EmptyState
            icon={Search}
            title={`No results for "${q}"`}
            body="Check the spelling or try a destination, spot, or service such as stay, food, or boat."
            action={{ label: 'Explore instead', href: '/' }}
          />
        ) : (
          <div className="space-y-8">
            <p className="text-xs font-medium text-muted" role="status">
              Found <span className="font-bold text-fg">{totalMatches}</span>{' '}
              {totalMatches === 1 ? 'match' : 'matches'} for &ldquo;{q}&rdquo;
            </p>

            {data.destinations.length > 0 ? (
              <section aria-labelledby="group-destinations">
                <h2
                  id="group-destinations"
                  className="text-xs font-bold uppercase tracking-wider text-muted"
                >
                  Destinations
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {data.destinations.map((dest) => (
                    <li key={dest.slug}>
                      <Link
                        href={`/d/${dest.slug}`}
                        className="glass-card group flex items-center gap-3 rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
                      >
                        <span className="grid size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary">
                          <Compass className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-fg group-hover:text-primary">
                            {dest.name}
                          </span>
                          <span className="block truncate text-xs text-muted">{dest.tagline}</span>
                        </span>
                        <ChevronRight className="size-4 flex-none text-muted" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {data.spots.length > 0 ? (
              <section aria-labelledby="group-spots">
                <h2
                  id="group-spots"
                  className="text-xs font-bold uppercase tracking-wider text-muted"
                >
                  Spots
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {data.spots.map((spot) => (
                    <li key={`${spot.destinationSlug}-${spot.slug}`}>
                      <Link
                        href={`/d/${spot.destinationSlug}/s/${spot.slug}`}
                        className="glass-card group flex items-center gap-3 rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
                      >
                        <span className="grid size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary">
                          <MapPin className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-fg group-hover:text-primary">
                            {spot.name}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {spot.kind} · {spot.destinationName}
                          </span>
                        </span>
                        <ChevronRight className="size-4 flex-none text-muted" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {data.listings.length > 0 ? (
              <section aria-labelledby="group-listings">
                <h2
                  id="group-listings"
                  className="text-xs font-bold uppercase tracking-wider text-muted"
                >
                  Listings & Services
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {data.listings.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={`/l/${item.slug}`}
                        className="glass-card group flex items-center gap-3 rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
                      >
                        <span className="grid size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary">
                          <Store className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-fg group-hover:text-primary">
                            {item.title}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {item.type} · {item.destinationName}
                            {item.fromPriceMinor > 0
                              ? ` · From ${formatMoney(item.fromPriceMinor, item.currency)}`
                              : ''}
                          </span>
                        </span>
                        <ChevronRight className="size-4 flex-none text-muted" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {data.providers.length > 0 ? (
              <section aria-labelledby="group-providers">
                <h2
                  id="group-providers"
                  className="text-xs font-bold uppercase tracking-wider text-muted"
                >
                  Providers
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {data.providers.map((prv) => (
                    <li key={prv.publicId}>
                      <Link
                        href={`/d/${prv.destinationSlug}`}
                        className="glass-card group flex items-center gap-3 rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
                      >
                        <span className="grid size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary">
                          <Building2 className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-fg group-hover:text-primary">
                            {prv.name}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {prv.kindSummary ?? 'Provider'} · {prv.destinationName}
                          </span>
                        </span>
                        <ChevronRight className="size-4 flex-none text-muted" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

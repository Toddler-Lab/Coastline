import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { resolveSearchType } from '@/lib/search-type';
import { NearbyDirectory } from '@/components/search/nearby-directory';
import { ServiceDirectory } from '@/components/search/service-directory';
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
import { getI18n } from '@/lib/i18n-server';
import { localizedName, translate } from '@/lib/i18n';
import { spotKindLabel } from '@/lib/places';
import type { SpotKind } from '@coastline/api-contracts';
import { SERVICE_KEYS, SERVICES, serviceHref } from '@/lib/services';
import { placeHero } from '@/lib/place-media';
import { ErrorState, EmptyState } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { SearchField } from '@/components/patterns/search-field';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'search.title') };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const view = resolveSearchType(query);
  if (view.kind === 'redirect') redirect(view.href);
  if (view.kind === 'nearby') return <NearbyDirectory searchParams={searchParams} />;
  if (view.kind === 'service') {
    return <ServiceDirectory service={view.key} searchParams={searchParams} />;
  }
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  const viewer = await getViewer();
  const { lang, m } = await getI18n();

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
    ? data.destinations.length + data.spots.length + data.listings.length + data.providers.length
    : 0;

  return (
    <div className="page pb-16">
      <PageHeader
        title={m('search.title')}
        backHref="/"
        backLabel={m('common.backToExplore')}
        className="lg:pt-6"
      />
      <SearchField index={index} defaultValue={q} placeholder={m('search.placeholder')} />
      <div className="mt-6">
        {offline ? (
          <ErrorState
            title={m('common.errorTitle')}
            message={m('search.offline')}
            retryLabel={m('common.retry')}
            retryHref={`/search?q=${encodeURIComponent(q)}`}
          />
        ) : !q ? (
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <div className="space-y-5 lg:col-span-4">
              <div className="bg-surface shadow-1 ring-1 ring-line rounded-2xl p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  {m('search.popular')}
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
                    <NavLink
                      key={term}
                      href={`/search?q=${encodeURIComponent(term)}`}
                      className="bg-surface-alt rounded-full px-3.5 py-1.5 text-xs font-semibold text-fg transition-colors hover:bg-action-bg hover:text-action-fg"
                    >
                      {term}
                    </NavLink>
                  ))}
                </div>
              </div>

              <div className="bg-surface shadow-1 ring-1 ring-line rounded-2xl p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  {lang === 'bn' ? 'সেবা অনুযায়ী খুঁজুন' : 'Browse by service'}
                </p>
                <ul className="mt-3 grid grid-cols-2 gap-2">
                  {SERVICE_KEYS.map((key) => {
                    const Icon = SERVICES[key].icon;
                    return (
                      <li key={key}>
                        <NavLink
                          href={serviceHref(key)}
                          className="flex min-h-11 items-center gap-2 rounded-xl bg-surface-alt px-3 py-2 text-xs font-semibold text-fg transition-colors hover:bg-primary-soft hover:text-primary"
                        >
                          <Icon aria-hidden className="size-4 shrink-0 text-primary" />
                          <span className="truncate">
                            {lang === 'bn' ? SERVICES[key].labelBn : SERVICES[key].label}
                          </span>
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            <section
              aria-labelledby="search-destinations-title"
              className="space-y-3 lg:col-span-8"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 id="search-destinations-title" className="text-title text-ink">
                    {m('search.discover')}
                  </h2>
                  <p className="text-body-sm text-muted">{m('search.discoverBody')}</p>
                </div>
                <NavLink
                  href="/destinations"
                  className="shrink-0 text-label text-primary hover:underline"
                >
                  {lang === 'bn' ? 'সব গন্তব্য' : 'All destinations'}
                </NavLink>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {destinations.slice(0, 6).map((dest) => (
                  <li key={dest.slug}>
                    <NavLink veil
                      href={`/d/${dest.slug}`}
                      className="group block overflow-hidden rounded-2xl bg-surface shadow-1 ring-1 ring-line transition-all hover:-translate-y-0.5 hover:shadow-2"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-surface-alt">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={placeHero(dest)}
                          alt={localizedName(dest, lang)}
                          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-4">
                        <p className="text-title-sm text-ink group-hover:text-primary">
                          {localizedName(dest, lang)}
                        </p>
                        <p className="mt-1 line-clamp-2 text-body-sm text-muted">{dest.tagline}</p>
                      </div>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : totalMatches === 0 || !data ? (
          <EmptyState
            icon={Search}
            title={m('search.noResultsFor', { query: q })}
            body={m('search.noResultsHint')}
            action={{ label: m('search.exploreInstead'), href: '/' }}
          />
        ) : (
          <div className="space-y-8">
            <p className="text-xs font-medium text-muted" role="status">
              {totalMatches === 1
                ? m('search.foundOne', { query: q })
                : m('search.found', { count: totalMatches, query: q })}
            </p>

            {data.destinations.length > 0 ? (
              <section aria-labelledby="group-destinations">
                <h2
                  id="group-destinations"
                  className="text-xs font-bold uppercase tracking-wider text-muted"
                >
                  {m('search.destinations')}
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.destinations.map((dest) => (
                    <li key={dest.slug}>
                      <NavLink
                        href={`/d/${dest.slug}`}
                        className="bg-surface shadow-1 ring-1 ring-line group flex items-center gap-3 rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
                      >
                        <span className="grid size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary">
                          <Compass className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-fg group-hover:text-primary">
                            {localizedName(dest, lang)}
                          </span>
                          <span className="block truncate text-xs text-muted">{dest.tagline}</span>
                        </span>
                        <ChevronRight className="size-4 flex-none text-muted" aria-hidden />
                      </NavLink>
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
                  {m('search.spots')}
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.spots.map((spot) => (
                    <li key={`${spot.destinationSlug}-${spot.slug}`}>
                      <NavLink
                        href={`/d/${spot.destinationSlug}/s/${spot.slug}`}
                        className="bg-surface shadow-1 ring-1 ring-line group flex items-center gap-3 rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
                      >
                        <span className="grid size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary">
                          <MapPin className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-fg group-hover:text-primary">
                            {localizedName(spot, lang)}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {spotKindLabel(spot.kind as SpotKind, lang) ?? spot.kind} ·{' '}
                            {spot.destinationName}
                          </span>
                        </span>
                        <ChevronRight className="size-4 flex-none text-muted" aria-hidden />
                      </NavLink>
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
                  {m('search.listings')}
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.listings.map((item) => (
                    <li key={item.id}>
                      <NavLink
                        href={`/l/${item.slug}`}
                        className="bg-surface shadow-1 ring-1 ring-line group flex items-center gap-3 rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
                      >
                        <span className="grid size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary">
                          <Store className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-fg group-hover:text-primary">
                            {localizedName(item, lang)}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {item.type} · {item.destinationName}
                            {item.fromPriceMinor > 0
                              ? ` · ${m('listing.from', { price: formatMoney(item.fromPriceMinor, item.currency, lang) })}`
                              : ''}
                          </span>
                        </span>
                        <ChevronRight className="size-4 flex-none text-muted" aria-hidden />
                      </NavLink>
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
                  {m('search.providers')}
                </h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.providers.map((prv) => (
                    <li key={prv.publicId}>
                      <NavLink
                        href={`/d/${prv.destinationSlug}`}
                        className="bg-surface shadow-1 ring-1 ring-line group flex items-center gap-3 rounded-2xl p-4 transition-all hover:border-primary/40 hover:shadow-md"
                      >
                        <span className="grid size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary">
                          <Building2 className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-fg group-hover:text-primary">
                            {localizedName(prv, lang)}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {prv.kindSummary ?? m('search.provider')} · {prv.destinationName}
                          </span>
                        </span>
                        <ChevronRight className="size-4 flex-none text-muted" aria-hidden />
                      </NavLink>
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

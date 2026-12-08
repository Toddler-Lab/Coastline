import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass, MapPin, ArrowRight } from '@/components/ui/icons';
import { DRONE_DESTINATIONS } from '@/lib/scenic-places-data';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { getI18n } from '@/lib/i18n-server';
import { translate } from '@/lib/i18n';
import { localizeDigits } from '@/lib/format';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return {
    title: `${translate(lang, 'destinations.pageTitle')} | Coastline`,
    description:
      'Explore the 5 premier tourism territories of Bangladesh: Cox’s Bazar, Sylhet, Rangamati, Bandarban, and Sundarbans.',
  };
}

export default async function DestinationsPage() {
  const { lang, m } = await getI18n();
  const bn = lang === 'bn';
  return (
    <div className="page pb-16">
      <PageHeader
        title={m('destinations.pageTitle')}
        subtitle={m('destinations.pageSubtitle')}
        className="lg:pt-4"
      />

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        {DRONE_DESTINATIONS.map((dest, idx) => {
          const isFullWidth =
            idx === DRONE_DESTINATIONS.length - 1 && DRONE_DESTINATIONS.length % 2 === 1;
          return (
            <div
              key={dest.id}
              data-accent={dest.accent}
              className={`glass-card group relative flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 hover:shadow-2xl ${
                isFullWidth ? 'lg:col-span-2' : ''
              }`}
            >
              {/* Hero Image Container */}
              <div
                className={`relative w-full overflow-hidden bg-surface-alt ${
                  isFullWidth ? 'aspect-[16/9] lg:aspect-[21/9]' : 'aspect-[16/9]'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/media/places/${dest.hero}.webp`}
                  alt={bn ? dest.bn : dest.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/10" />

                {/* Telemetry pill */}
                <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#071316]/78 px-3 py-1 text-xs font-mono text-white backdrop-blur-md shadow-sm">
                    <Compass className="size-3.5 text-primary" />
                    {dest.coord}
                  </span>
                  <span className="rounded-full border border-white/20 bg-[#071316]/78 px-2.5 py-1 text-xs font-mono text-white backdrop-blur-md shadow-sm">
                    ALT {dest.alt}M
                  </span>
                </div>

                {/* Title & Tagline overlay */}
                <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary">
                      {m('destinations.territory', {
                        number: localizeDigits(String(idx + 1).padStart(2, '0'), lang),
                      })}
                    </span>
                    <span lang={bn ? 'en' : 'bn'} className="text-sm text-white/85">
                      {bn ? dest.name : dest.bn}
                    </span>
                  </div>
                  <h2 className="mt-1 text-2xl font-extrabold md:text-3xl">
                    {bn ? dest.bn : dest.name}
                  </h2>
                  <p className="mt-1 text-xs text-white/85 line-clamp-2">
                    {bn ? dest.tagBn : dest.tag}
                  </p>
                </div>
              </div>

              {/* Destination Info & Spots Drawer */}
              <div className="flex flex-1 flex-col p-6">
                <div className="grid grid-cols-1 gap-3 border-b border-line pb-4 text-xs sm:grid-cols-2 sm:gap-4">
                  <div>
                    <span className="block font-medium text-muted">
                      {m('destinations.bestSeason')}
                    </span>
                    <span lang="en" className="mt-0.5 block font-bold text-fg">
                      {dest.best}
                    </span>
                  </div>
                  <div>
                    <span className="block font-medium text-muted">
                      {m('destinations.gettingThere')}
                    </span>
                    <span lang="en" className="mt-0.5 block font-bold text-fg">
                      {dest.getThere}
                    </span>
                  </div>
                </div>

                {/* Spot pills inside this destination */}
                <div className="mt-4">
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                    {m('destinations.touristSpots', { count: dest.spots.length })}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {dest.spots.map((spot) => (
                      <Link
                        key={spot.id}
                        href={`/d/${dest.id}/s/${spot.id}`}
                        className="glass-tile inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-fg transition-colors hover:border-primary/40 hover:bg-action-bg hover:text-action-fg"
                      >
                        <MapPin className="size-3 text-primary" />
                        {bn ? spot.bn : spot.name}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 mt-6">
                  <span className="min-w-0 text-xs text-muted">{m('destinations.fullGuide')}</span>
                  <Link
                    href={`/d/${dest.id}`}
                    className="inline-flex flex-none items-center gap-2 rounded-xl bg-action-bg px-4 py-2.5 text-xs font-bold text-action-fg shadow-md transition-all hover:bg-[#148f85]"
                  >
                    {m('spot.exploreDestination', { name: bn ? dest.bn : dest.name })}{' '}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

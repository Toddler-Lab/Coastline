import { ActivitiesDirectory } from '@/components/activities/activities-directory';
import { PhotographerMarketplace } from '@/components/photographers/marketplace';
import { RidesDirectory } from '@/components/rides/rides-directory';
import { NavLink } from '@/components/ui/progress-line';
import { MapPin } from '@/components/ui/icons';
import { loadDestinations } from '@/lib/places-server';
import { getViewer } from '@/lib/session';
import { getI18n } from '@/lib/i18n-server';
import { localizedName } from '@/lib/i18n';
import { SERVICES, serviceHref, type ServiceKey } from '@/lib/services';
import { FoodDirectory } from './food-directory';
import { StayDirectory } from './stay-directory';
import { SunbedDirectory } from './sunbed-directory';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * A service across Bangladesh (`/search?type=<service>`, build checklist 44.4): the destinations
 * that offer it as chips into each destination's own list, then the cross-destination directory.
 */
export async function ServiceDirectory({
  service,
  searchParams,
}: {
  service: ServiceKey;
  searchParams: SearchParams;
}) {
  const viewer = await getViewer();
  const { lang, t } = await getI18n();
  const { destinations } = await loadDestinations(viewer.userId);
  const query = await searchParams;
  const label = lang === 'bn' ? SERVICES[service].labelBn : SERVICES[service].label;

  return (
    <div className="space-y-6">
      {destinations.length > 0 ? (
        <nav
          aria-label={t(`${label} by destination`, `গন্তব্য অনুযায়ী ${label}`)}
          className="page flex flex-wrap items-center gap-2"
        >
          <span className="text-caption text-muted">{t('Open in', 'যেখানে দেখুন')}</span>
          {destinations.map((destination) => (
            <NavLink
              key={destination.slug}
              href={serviceHref(service, destination.slug)}
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-label text-ink ring-1 ring-line transition-colors hover:bg-surface-alt"
            >
              <MapPin aria-hidden className="size-4 text-primary" />
              {localizedName(destination, lang)}
            </NavLink>
          ))}
        </nav>
      ) : null}
      {service === 'stay' ? (
        <StayDirectory searchParams={searchParams} />
      ) : service === 'food' ? (
        <FoodDirectory searchParams={searchParams} />
      ) : service === 'sunbeds' ? (
        <SunbedDirectory searchParams={searchParams} />
      ) : service === 'rides' ? (
        <div className="page">
          <RidesDirectory
            initialRouteCode={
              typeof query.route === 'string' && query.route ? query.route : undefined
            }
          />
        </div>
      ) : service === 'photographers' ? (
        <div className="page">
          <PhotographerMarketplace />
        </div>
      ) : (
        <div className="page">
          <ActivitiesDirectory />
        </div>
      )}
    </div>
  );
}

import type { Metadata } from 'next';
import { getViewer } from '@/lib/session';
import { getI18n } from '@/lib/i18n-server';
import { localizedName, translate } from '@/lib/i18n';
import {
  currentDestinationSlug,
  loadDestination,
  loadDestinations,
  loadNearby,
} from '@/lib/places-server';
import { Card } from '@/components/ui/display';
import { EmergencyFacilities } from '@/components/patterns/emergency-facilities';
import { emergencyFacilities } from '@/lib/emergency-facilities';
import { AlertList } from '@/components/patterns/alerts';
import { EmergencyContacts, NoDispatchNote } from '@/components/patterns/help-sections';
import { PageHeader } from '@/components/patterns/spot-hub-sections';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'emergency.title') };
}

export default async function EmergencyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang, m } = await getI18n();
  const viewer = await getViewer();
  const { destinations } = await loadDestinations(viewer.userId);
  const query = await searchParams;
  const requested = typeof query.destination === 'string' ? query.destination : null;
  const slug =
    requested && destinations.some((d) => d.slug === requested)
      ? requested
      : await currentDestinationSlug(destinations);
  const destination = slug ? await loadDestination(slug, viewer.userId).catch(() => null) : null;
  const alerts = destination?.alerts ?? [];
  const facilities = destination
    ? await loadNearby(destination.latitude, destination.longitude, viewer.userId, 'FACILITY')
    : { items: [], offline: true };

  return (
    <div className="page max-w-3xl">
      <PageHeader
        title={m('emergency.title')}
        subtitle={destination ? localizedName(destination, lang) : undefined}
        backHref="/help"
        backLabel={m('common.backToHelp')}
        className="lg:pt-6"
      />
      <div className="space-y-6">
        {/* Falls back to the national number 999 when no numbers are loaded. */}
        <EmergencyContacts contacts={destination?.emergencyContacts} lang={lang} />
        <NoDispatchNote lang={lang} />
        {alerts.length > 0 ? (
          <section aria-labelledby="alerts-title">
            <h2 id="alerts-title" className="mb-3 text-title">
              {m('emergency.alerts')}
            </h2>
            <AlertList alerts={alerts} lang={lang} />
          </section>
        ) : null}
        <Card className="p-4">
          <h2 className="text-title-sm">{m('emergency.whenYouCall')}</h2>
          <p className="mt-1 text-body-sm text-muted">{m('emergency.whenYouCallBody')}</p>
        </Card>
        <section aria-labelledby="nearby-title">
          <h2 id="nearby-title" className="mb-3 text-title">
            {m('emergency.nearby')}
          </h2>
          <EmergencyFacilities
            initialItems={emergencyFacilities(facilities.items, destination?.slug)}
            destination={destination?.slug}
            offline={facilities.offline}
            lang={lang}
          />
        </section>
        <p className="text-caption text-muted">{m('emergency.source')}</p>
      </div>
    </div>
  );
}

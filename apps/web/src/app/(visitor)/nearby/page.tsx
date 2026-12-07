import type { Metadata } from 'next';
import { getViewer } from '@/lib/session';
import {
  currentDestinationSlug,
  loadDestination,
  loadDestinations,
  loadNearby,
} from '@/lib/places-server';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { NearbyExplorer } from '@/components/patterns/nearby-explorer';
import { getI18n } from '@/lib/i18n-server';
import { localizedName, translate } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'nearby.title') };
}

export default async function NearbyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const viewer = await getViewer();
  const { lang, m, t } = await getI18n();
  const { destinations } = await loadDestinations(viewer.userId);
  const slug =
    (typeof query.destination === 'string' ? query.destination : null) ??
    (await currentDestinationSlug(destinations)) ??
    'coxs-bazar';
  const dest = await loadDestination(slug, viewer.userId).catch(() => null);

  const lat =
    typeof query.lat === 'string' && Number.isFinite(Number(query.lat))
      ? Number(query.lat)
      : (dest?.latitude ?? 21.4143);
  const lng =
    typeof query.lng === 'string' && Number.isFinite(Number(query.lng))
      ? Number(query.lng)
      : (dest?.longitude ?? 91.9843);

  const { items } = await loadNearby(lat, lng, viewer.userId);

  return (
    <div className="page max-w-4xl">
      <PageHeader
        title={m('nearby.title')}
        subtitle={t(
          'Facilities, stays, dining, sunbeds, and activities within 5 km',
          '৫ কিমির মধ্যে সুবিধা, থাকার জায়গা, খাবার, সানবেড ও অ্যাক্টিভিটি',
        )}
        backHref={dest ? `/d/${dest.slug}` : '/'}
        backLabel={
          dest
            ? t(`Back to ${dest.name}`, `${localizedName(dest, lang)}-এ ফিরে যান`)
            : m('common.backToExplore')
        }
        className="lg:pt-6"
      />
      <NearbyExplorer
        initialItems={items}
        defaultLat={lat}
        defaultLng={lng}
        placeLabel={dest ? localizedName(dest, lang) : t("Cox's Bazar", 'কক্সবাজার')}
      />
    </div>
  );
}

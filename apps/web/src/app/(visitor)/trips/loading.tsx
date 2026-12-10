import { TripsSkeleton } from '@/components/ui/page-skeletons';
import { getI18n } from '@/lib/i18n-server';

/** Route-level skeleton for this page shape (design.md §9). */
export default async function Loading() {
  const { t } = await getI18n();
  return <TripsSkeleton label={t('Loading your trips', 'আপনার ট্রিপ লোড হচ্ছে')} />;
}

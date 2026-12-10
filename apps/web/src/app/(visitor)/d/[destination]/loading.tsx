import { HubSkeleton } from '@/components/ui/page-skeletons';
import { getI18n } from '@/lib/i18n-server';

/** Route-level skeleton for this page shape (design.md §9). */
export default async function Loading() {
  const { t } = await getI18n();
  return <HubSkeleton label={t('Loading the destination', 'গন্তব্য লোড হচ্ছে')} />;
}

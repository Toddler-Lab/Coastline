import type { Metadata } from 'next';
import Link from 'next/link';
import { VirtualGuideChat } from '@/components/guide/virtual-guide-chat';
import { getI18n } from '@/lib/i18n-server';
import { Container } from '@/components/ui/container';

export const metadata: Metadata = {
  title: 'Nautix — Virtual Guide | Coastline',
  description:
    'Chat with Nautix, Coastline’s virtual travel guide for destination tips, spot suggestions, and bookable listings across Bangladesh.',
};

export default async function VirtualGuidePage() {
  const { t } = await getI18n();

  return (
    <Container className="max-w-4xl py-6 sm:py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-fg sm:text-3xl">
            {t('Nautix — Virtual Guide', 'নটিক্স — ভার্চুয়াল গাইড')}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {t(
              'Conversational trip ideas grounded in Coastline destinations, spots, and live listings.',
              'কোস্টলাইনের গন্তব্য, স্পট ও বুকযোগ্য সেবার ওপর ভিত্তি করে ভ্রমণ পরামর্শ।',
            )}
          </p>
        </div>
        <Link
          href="/planner"
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-fg transition hover:bg-surface-alt"
        >
          {t('Open Route Planner', 'রুট প্ল্যানার খুলুন')}
        </Link>
      </div>

      <VirtualGuideChat variant="page" />
    </Container>
  );
}

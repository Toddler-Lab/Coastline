'use client';

import { CalendarDays, LifeBuoy, QrCode, ShieldCheck } from '@/components/ui/icons';
import { SpotlightCard, StaggerGrid, StaggerItem } from '@/components/motion/primitives';

const ITEMS = [
  {
    icon: QrCode,
    enTitle: 'Offline QR tickets',
    bnTitle: 'অফলাইন কিউআর টিকিট',
    enBody: 'Your confirmed tickets stay cached on-device even on weak coastal signal.',
    bnBody: 'দুর্বল নেটওয়ার্কেও আপনার নিশ্চিত করা টিকিট ফোনেই সংরক্ষিত থাকে।',
  },
  {
    icon: CalendarDays,
    enTitle: 'All-in-one Trips',
    bnTitle: 'সব ট্রিপ এক জায়গায়',
    enBody: 'Sunbeds, stays, dining, rides, activities & photo jobs in one timeline.',
    bnBody: 'সানবেড, থাকা, খাবার, রাইড, অ্যাক্টিভিটি ও ফটো জব এক টাইমলাইনে।',
  },
  {
    icon: ShieldCheck,
    enTitle: 'Independent & transparent',
    bnTitle: 'স্বচ্ছ ও স্বতন্ত্র প্ল্যাটফর্ম',
    enBody: 'Clear upfront pricing with server-verified availability and receipts.',
    bnBody: 'আগেই পরিষ্কার মূল্য, সার্ভার-যাচাইকৃত প্রাপ্যতা ও পূর্ণ রসিদ।',
  },
  {
    icon: LifeBuoy,
    enTitle: 'Local spot desks',
    bnTitle: 'স্থানীয় স্পট ডেস্ক সহায়তা',
    enBody: 'Destination alerts, lost & found matching, and booking support.',
    bnBody: 'গন্তব্যের সতর্কতা, হারানো-পাওয়া ও বুকিং সংক্রান্ত সহায়তা।',
  },
] as const;

export function LandingTrustStrip({
  lang = 'en',
  liteMode = false,
}: {
  lang?: 'en' | 'bn';
  liteMode?: boolean;
}) {
  const bn = lang === 'bn';
  return (
    <section
      aria-label={bn ? 'কোস্টলাইন কেন বেছে নেবেন' : 'Why travelers use Coastline'}
      className="px-5 py-6 sm:px-8 sm:py-8"
    >
      <StaggerGrid lite={liteMode} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <StaggerItem key={item.enTitle} lite={liteMode}>
              <SpotlightCard
                lift={!liteMode}
                className="glass-tile flex h-full items-start gap-3.5 rounded-2xl border border-[var(--glass-edge)] p-4"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-label font-bold text-fg">
                    {bn ? item.bnTitle : item.enTitle}
                  </h3>
                  <p className="mt-1 text-caption text-muted">{bn ? item.bnBody : item.enBody}</p>
                </div>
              </SpotlightCard>
            </StaggerItem>
          );
        })}
      </StaggerGrid>
    </section>
  );
}

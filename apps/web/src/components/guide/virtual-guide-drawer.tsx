'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/components/patterns/language';
import { Sheet } from '@/components/ui/sheet';
import { ExternalLink, Sparkles } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { VirtualGuideChat } from './virtual-guide-chat';

export function VirtualGuideTopButton({
  className,
  compactOnMobile = false,
}: {
  className?: string;
  compactOnMobile?: boolean;
} = {}) {
  const [open, setOpen] = useState(false);
  const { lang } = useLanguage();
  const label = lang === 'bn' ? 'গাইড' : 'Guide';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={lang === 'bn' ? 'ভার্চুয়াল গাইড খুলুন' : 'Open Virtual Guide'}
        title={label}
        className={cn(
          'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line text-label transition-colors hover:bg-surface-alt',
          compactOnMobile ? 'w-11 px-0 sm:w-auto sm:px-4' : 'px-4',
          className,
        )}
      >
        <Sparkles aria-hidden className="size-4 text-primary" />
        <span className={compactOnMobile ? 'hidden sm:inline' : undefined}>{label}</span>
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={lang === 'bn' ? 'নটিক্স — ভার্চুয়াল গাইড' : 'Nautix — Virtual Guide'}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">
              {lang === 'bn'
                ? 'তাৎক্ষণিক ভ্রমণ পরামর্শ ও বুকিং লিংক'
                : 'Instant travel answers grounded in Coastline'}
            </p>
            <Link
              href="/guide"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              {lang === 'bn' ? 'পূর্ণ পাতায় খুলুন' : 'Open full page'}
              <ExternalLink className="size-3" aria-hidden />
            </Link>
          </div>
          <VirtualGuideChat variant="sheet" onNavigate={() => setOpen(false)} />
        </div>
      </Sheet>
    </>
  );
}

'use client';

import Link from 'next/link';
import { Compass, Heart, Phone, Umbrella, Utensils, BedDouble } from '@/components/ui/icons';
import { localizeDigits } from '@/lib/format';
import { LogoMark } from './logo';
import { useLanguage } from './language';

export function SiteFooter() {
  const { lang, t } = useLanguage();
  return (
    <footer className="no-print relative z-10 mt-16 border-t border-[var(--glass-edge)] bg-[var(--glass-chrome-scrolled)] backdrop-blur-2xl backdrop-saturate-180 shadow-[inset_0_1px_0_var(--glass-rim)] pb-[calc(var(--bottombar-h)+env(safe-area-inset-bottom)+16px)] lg:pb-0">
      <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-6 lg:px-10 md:py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand & Purpose */}
          <div className="lg:col-span-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-lg font-extrabold text-fg"
            >
              <LogoMark className="size-7" />
              <span>Coastline</span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                {t('Bangladesh 2026', 'বাংলাদেশ ২০২৬')}
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-muted">
              {t(
                'Next-generation tourism platform connecting travelers with beach sunbeds, heritage stays, local cuisine, and local guides across Bangladesh.',
                'বাংলাদেশজুড়ে সৈকতের সানবেড, ঐতিহ্যবাহী থাকার জায়গা, স্থানীয় খাবার ও গাইডের সঙ্গে ভ্রমণকারীদের যুক্ত করার পর্যটন প্ল্যাটফর্ম।',
              )}
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs text-muted">
              <span>
                {t(
                  'Independent platform · Commission on bookings · Sandbox payments',
                  'স্বাধীন প্ল্যাটফর্ম · বুকিংয়ে কমিশন · স্যান্ডবক্স পেমেন্ট',
                )}
              </span>
            </div>
          </div>

          {/* Destinations Column */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-fg">
              {t('Destinations', 'গন্তব্য')}
            </p>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li>
                <Link href="/d/coxs-bazar" className="transition-colors hover:text-primary">
                  {t("Cox's Bazar (Coast)", 'কক্সবাজার (উপকূল)')}
                </Link>
              </li>
              <li>
                <Link href="/d/sylhet" className="transition-colors hover:text-primary">
                  {t('Sylhet (Wetlands & Tea)', 'সিলেট (জলাভূমি ও চা)')}
                </Link>
              </li>
              <li>
                <Link href="/d/rangamati" className="transition-colors hover:text-primary">
                  {t('Rangamati (Kaptai Lake)', 'রাঙামাটি (কাপ্তাই হ্রদ)')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Experiences Column */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-fg">
              {t('Experiences', 'অভিজ্ঞতা')}
            </p>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li>
                <Link href="/sunbeds" className="transition-colors hover:text-primary">
                  {t('Sunbed Booking', 'সানবেড বুকিং')}
                </Link>
              </li>
              <li>
                <Link href="/stays" className="transition-colors hover:text-primary">
                  {t('Hotels & Resorts', 'হোটেল ও রিসোর্ট')}
                </Link>
              </li>
              <li>
                <Link href="/dining" className="transition-colors hover:text-primary">
                  {t('Dining & Sunbed Delivery', 'খাবার ও সানবেড ডেলিভারি')}
                </Link>
              </li>
              <li>
                <Link href="/photographers" className="transition-colors hover:text-primary">
                  {t('Beach Photographers', 'সৈকতের ফটোগ্রাফার')}
                </Link>
              </li>
              <li>
                <Link href="/trips" className="transition-colors hover:text-primary">
                  {t('Digital Tickets & Passes', 'ডিজিটাল টিকিট ও পাস')}
                </Link>
              </li>
              <li>
                <Link href="/saved" className="transition-colors hover:text-primary">
                  {t('Saved Wishlist', 'সংরক্ষিত তালিকা')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Safety & Help Column */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-fg">
              {t('Help & Safety', 'সহায়তা ও নিরাপত্তা')}
            </p>
            <ul className="mt-3 space-y-2 text-xs text-muted">
              <li>
                <a href="tel:01320169999" className="transition-colors hover:text-primary">
                  {t('Tourist Police', 'ট্যুরিস্ট পুলিশ')}: {localizeDigits('01320-169999', lang)}
                </a>
                <p className="text-xs text-muted">
                  {t(
                    'Coastline does not dispatch police or rescue.',
                    'কোস্টলাইন পুলিশ বা উদ্ধারকারী পাঠায় না।',
                  )}
                </p>
              </li>
              <li>
                <a
                  href="tel:999"
                  className="font-semibold text-danger hover:underline flex items-center gap-1.5"
                >
                  <Phone className="size-3.5" />{' '}
                  {t('999 National Emergency', '৯৯৯ জাতীয় জরুরি সেবা')}
                </a>
              </li>
              <li>
                <Link href="/help/lost-found" className="transition-colors hover:text-primary">
                  {t('Lost & Found Desk', 'হারানো ও প্রাপ্তি ডেস্ক')}
                </Link>
              </li>
              <li>
                <Link href="/help" className="transition-colors hover:text-primary">
                  {t('Help Center & FAQs', 'সহায়তা কেন্দ্র ও প্রশ্নোত্তর')}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="transition-colors hover:text-primary">
                  {t('Privacy & Terms', 'গোপনীয়তা ও শর্তাবলি')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-line/60 pt-6 text-xs text-muted sm:flex-row">
          <p>
            {t(
              '© 2026 Coastline Bangladesh. All rights reserved.',
              '© ২০২৬ কোস্টলাইন বাংলাদেশ। সর্বস্বত্ব সংরক্ষিত।',
            )}
          </p>
          <div className="flex gap-4">
            <Link href="/terms" className="hover:text-fg">
              {t('Terms', 'শর্তাবলি')}
            </Link>
            <Link href="/privacy" className="hover:text-fg">
              {t('Privacy', 'গোপনীয়তা')}
            </Link>
            <Link href="/about" className="hover:text-fg">
              {t('About Coastline', 'কোস্টলাইন সম্পর্কে')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

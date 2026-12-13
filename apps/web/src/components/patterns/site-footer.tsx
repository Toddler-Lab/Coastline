'use client';
import { NavLink } from '@/components/ui/progress-line';

import { usePathname } from 'next/navigation';
import { Phone } from '@/components/ui/icons';
import { Container } from '@/components/ui/container';
import { SERVICE_KEYS, SERVICES, serviceHref } from '@/lib/services';
import { useLanguage } from './language';
import { LogoMark } from './logo';

export interface FooterDestination {
  slug: string;
  name: string;
  nameBn?: string | null;
}

const LINK = 'inline-flex min-h-8 items-center transition-colors hover:text-primary';

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-label text-ink">{title}</p>
      <ul className="mt-3 space-y-1 text-body-sm text-muted">{children}</ul>
    </div>
  );
}

/**
 * Footer (build checklist 44.6): destinations come from data, services from the one vocabulary,
 * and help is a single "Help & emergency" link plus the national number and no-dispatch note.
 */
export function SiteFooter({ destinations = [] }: { destinations?: FooterDestination[] }) {
  const pathname = usePathname();
  const { lang, t } = useLanguage();
  if (pathname === '/plan') return null;
  const name = (d: FooterDestination) => (lang === 'bn' && d.nameBn ? d.nameBn : d.name);

  return (
    <footer className="no-print relative z-10 mt-16 border-t border-line bg-surface pb-[calc(var(--bottombar-h)+env(safe-area-inset-bottom)+16px)] lg:pb-0">
      <Container className="py-12 md:py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <NavLink
              href="/"
              className="inline-flex items-center gap-2.5 text-[19px] font-extrabold tracking-[-0.02em] text-ink"
            >
              <LogoMark className="size-7" />
              Coastline
            </NavLink>
            <p className="mt-3 max-w-sm text-body-sm text-muted">
              {t(
                'An independent platform for booking stays, food, sunbeds, rides and local experiences across Bangladesh.',
                'বাংলাদেশজুড়ে থাকা, খাবার, সানবেড, যাতায়াত ও স্থানীয় অভিজ্ঞতা বুক করার একটি স্বাধীন প্ল্যাটফর্ম।',
              )}
            </p>
            <div className="mt-4 space-y-1 text-body-sm">
              <a
                href="tel:999"
                className="inline-flex min-h-8 items-center gap-1.5 font-semibold text-danger hover:underline"
              >
                <Phone aria-hidden className="size-4" />
                {t('999 National Emergency', '৯৯৯ জাতীয় জরুরি সেবা')}
              </a>
              <p className="text-muted">
                {t(
                  'Coastline does not dispatch police or rescue.',
                  'কোস্টলাইন পুলিশ বা উদ্ধারকারী পাঠায় না।',
                )}
              </p>
            </div>
          </div>

          {destinations.length > 0 ? (
            <Column title={t('Destinations', 'গন্তব্য')}>
              {destinations.map((destination) => (
                <li key={destination.slug}>
                  <NavLink href={`/d/${destination.slug}`} className={LINK}>
                    {name(destination)}
                  </NavLink>
                </li>
              ))}
            </Column>
          ) : null}

          <Column title={t('Services', 'সেবা')}>
            {SERVICE_KEYS.map((key) => (
              <li key={key}>
                <NavLink href={serviceHref(key)} className={LINK}>
                  {lang === 'bn' ? SERVICES[key].labelBn : SERVICES[key].label}
                </NavLink>
              </li>
            ))}
          </Column>

          <Column title={t('Your trips', 'আপনার ট্রিপ')}>
            <li>
              <NavLink href="/trips" className={LINK}>
                {t('Trips', 'ট্রিপ')}
              </NavLink>
            </li>
            <li>
              <NavLink href="/plan" className={LINK}>
                {t('Plan a route', 'রুট পরিকল্পনা')}
              </NavLink>
            </li>
            <li>
              <NavLink href="/account" className={LINK}>
                {t('Account', 'অ্যাকাউন্ট')}
              </NavLink>
            </li>
            <li>
              <NavLink href="/help" className={LINK}>
                {t('Help & emergency', 'সহায়তা ও জরুরি')}
              </NavLink>
            </li>
          </Column>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-line pt-6 text-caption text-muted sm:flex-row">
          <p>{t('© Coastline. All rights reserved.', '© কোস্টলাইন। সর্বস্বত্ব সংরক্ষিত।')}</p>
          <div className="flex gap-4">
            <NavLink href="/terms" className="hover:text-ink">
              {t('Terms', 'শর্তাবলি')}
            </NavLink>
            <NavLink href="/privacy" className="hover:text-ink">
              {t('Privacy', 'গোপনীয়তা')}
            </NavLink>
            <NavLink href="/about" className="hover:text-ink">
              {t('About Coastline', 'কোস্টলাইন সম্পর্কে')}
            </NavLink>
            <NavLink href="/become-a-provider" className="hover:text-ink">
              {t('Become a provider', 'প্রোভাইডার হোন')}
            </NavLink>
          </div>
        </div>
      </Container>
    </footer>
  );
}

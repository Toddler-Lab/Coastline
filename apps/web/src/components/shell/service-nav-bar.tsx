'use client';

import { LayoutDashboard } from '@/components/ui/icons';
import { NavLink } from '@/components/ui/progress-line';
import { useLanguage } from '@/components/patterns/language';
import { SERVICE_KEYS, SERVICES, serviceHref, type ServiceKey } from '@/lib/services';
import { cn } from '@/lib/cn';

export interface ServiceNavBarProps {
  destinationSlug: string;
  spotSlug?: string | null;
  activeService?: ServiceKey | 'all';
  className?: string;
}

const TAB_BASE =
  'inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-1 pb-2 pt-1.5 text-sm font-semibold transition-colors duration-[var(--t-fast)] sm:min-h-11 sm:gap-2 sm:pb-2.5 sm:pt-2 sm:text-label';
const TAB_ACTIVE = 'border-action-bg font-bold text-action-bg';
const TAB_INACTIVE = 'border-transparent text-muted hover:border-line hover:text-ink';

/**
 * Underlined service section tabs (design.md §5.2): `All` + the 6 bookable services with icons.
 * Scrolls horizontally on smartphones and distributes evenly left-to-right on desktop (`lg+`).
 */
export function ServiceNavBar({
  destinationSlug,
  spotSlug,
  activeService,
  className,
}: ServiceNavBarProps) {
  const { lang } = useLanguage();
  const allHref = spotSlug
    ? `/d/${destinationSlug}/s/${spotSlug}/book`
    : `/d/${destinationSlug}/book`;
  const allActive = activeService === 'all';

  return (
    <nav
      aria-label={lang === 'bn' ? 'সেবাসমূহ' : 'Services'}
      data-testid="service-nav-bar"
      className={cn('no-print mx-auto max-w-[1440px] border-b border-line', className)}
    >
      <div className="-mb-px flex items-center gap-3.5 overflow-x-auto scrollbar-none sm:gap-5 lg:justify-between lg:gap-2">
        <NavLink
          href={allHref}
          aria-current={allActive ? 'page' : undefined}
          className={cn(TAB_BASE, allActive ? TAB_ACTIVE : TAB_INACTIVE)}
        >
          <LayoutDashboard aria-hidden className="size-[18px] shrink-0" />
          <span>{lang === 'bn' ? 'সব' : 'All'}</span>
        </NavLink>

        {SERVICE_KEYS.map((key) => {
          const meta = SERVICES[key];
          const Icon = meta.icon;
          const active = activeService === key;
          return (
            <NavLink
              key={key}
              href={serviceHref(key, destinationSlug, spotSlug)}
              aria-current={active ? 'page' : undefined}
              className={cn(TAB_BASE, active ? TAB_ACTIVE : TAB_INACTIVE)}
            >
              <Icon aria-hidden className="size-[18px] shrink-0" />
              <span>{lang === 'bn' ? meta.labelBn : meta.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

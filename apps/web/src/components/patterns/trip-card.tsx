import { NavLink } from '@/components/ui/progress-line';
import { ChevronRight } from '@/components/ui/icons';
import type { TripItem } from '@/lib/trips';
import { SERVICES } from '@/lib/services';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/format';
import type { Language } from '@/lib/i18n';
import { StatusBadge } from '@/components/ui/badge';

export function TripCard({ trip, lang = 'en' }: { trip: TripItem; lang?: Language }) {
  const Icon = SERVICES[trip.service].icon;
  return (
    <NavLink
      href={`/trips/${encodeURIComponent(trip.ref)}`}
      className={cn(
        'bg-surface shadow-1 ring-1 ring-line group flex items-center gap-4 rounded-2xl p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg',
        trip.live && 'border-primary/50',
      )}
    >
      <span className="grid size-12 flex-none place-items-center rounded-2xl bg-primary/12 text-primary transition-transform group-hover:scale-105">
        <Icon aria-hidden className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-base font-bold text-fg transition-colors group-hover:text-primary">
            {trip.title}
          </span>
          {trip.live ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
              <span className="size-1.5 rounded-full bg-success animate-pulse" />
              {lang === 'bn' ? 'চলমান' : 'LIVE'}
            </span>
          ) : null}
        </span>
        <span className="block truncate text-xs text-muted">{trip.subtitle}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="tabular font-medium text-fg">{trip.timeLabel}</span>
          <StatusBadge tone={trip.status.tone} label={trip.status.label} />
        </span>
      </span>
      <span className="flex-none text-right">
        <span className="tabular block text-sm font-bold text-fg">
          {trip.amountMinor > 0 ? (
            formatMoney(trip.amountMinor, trip.currency, lang)
          ) : (
            <span className="font-medium text-muted">
              {lang === 'bn' ? 'কোনো জমা নেই' : 'No deposit'}
            </span>
          )}
        </span>
        <span className="hidden font-mono text-xs text-muted md:block">{trip.ref}</span>
      </span>
      <ChevronRight
        aria-hidden
        className="size-5 flex-none text-muted transition-colors group-hover:text-primary"
      />
    </NavLink>
  );
}

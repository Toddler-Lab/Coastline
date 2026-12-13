import { NavLink } from '@/components/ui/progress-line';
import { Camera, Car, ChevronRight } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { formatDateKey, formatDateTime, slotLabel } from '@/lib/format';
import { translate, type Language, type MessageKey } from '@/lib/i18n';
import type { Tone } from '@/lib/tone';
import type { TripRequest } from '@/lib/trip-requests';

const STATUS: Record<string, { tone: Tone; label: MessageKey }> = {
  OPEN: { tone: 'primary', label: 'trips.request.status.OPEN' },
  ACCEPTED: { tone: 'success', label: 'trips.request.status.ACCEPTED' },
  CANCELLED: { tone: 'neutral', label: 'trips.request.status.CANCELLED' },
  EXPIRED: { tone: 'neutral', label: 'trips.request.status.EXPIRED' },
  CLOSED: { tone: 'neutral', label: 'trips.request.status.CLOSED' },
};

export function TripRequestCard({
  request,
  lang = 'en',
}: {
  request: TripRequest;
  lang?: Language;
}) {
  const Icon = request.kind === 'PHOTO' ? Camera : Car;
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const status = STATUS[request.status];
  return (
    <NavLink
      href={request.href}
      className="bg-surface shadow-1 ring-1 ring-line group flex items-center gap-4 rounded-2xl p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      <span className="grid size-12 flex-none place-items-center rounded-2xl bg-primary/12 text-primary">
        <Icon aria-hidden className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-base font-bold text-fg group-hover:text-primary">
            {t(request.kind === 'PHOTO' ? 'trips.request.photo' : 'trips.request.ride')}
          </span>
          <StatusBadge
            tone={status?.tone ?? 'neutral'}
            label={status ? t(status.label) : request.status}
          />
        </span>
        <span className="block truncate text-xs text-muted">
          {request.destinationName} · {formatDateKey(request.date, lang)} ·{' '}
          {slotLabel(request.timeWindow, lang)}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="tabular font-medium text-fg">
            {t(request.bidCount === 1 ? 'trips.request.bidOne' : 'trips.request.bidMany', {
              count: request.bidCount,
            })}
          </span>
          {request.status === 'OPEN' ? (
            <span className="text-muted">
              {t('trips.request.bidsClose', { when: formatDateTime(request.bidsCloseAt, lang) })}
            </span>
          ) : null}
        </span>
      </span>
      <span className="hidden flex-none font-mono text-xs text-muted md:block">{request.ref}</span>
      <ChevronRight aria-hidden className="size-5 flex-none text-muted group-hover:text-primary" />
    </NavLink>
  );
}

import type { ComplaintPublicEventDto, ComplaintStaffEventDto } from '@coastline/api-contracts';
import { Lock } from '@/components/ui/icons';
import {
  COMPLAINT_ACTION_LABEL,
  COMPLAINT_STAFF_STATUS,
  complaintActionLabel,
} from '@/lib/complaints';
import type { Language } from '@/lib/i18n';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

/** Visitor history: only events the API marked visible, never staff names. */
export function PublicTimeline({
  events,
  lang = 'en',
}: {
  events: ComplaintPublicEventDto[];
  lang?: Language;
}) {
  return (
    <ol className="space-y-3 border-l border-line pl-4">
      {events.map((event, index) => (
        <li key={`${event.at}-${index}`} className="relative">
          <span
            aria-hidden
            className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-primary"
          />
          <p className="text-label">
            {complaintActionLabel(event.action, lang)}
            <span className="font-normal text-muted"> · {event.by}</span>
          </p>
          <p className="text-caption text-muted">{formatDateTime(event.at, lang)}</p>
          {event.note ? (
            <p className="mt-1 whitespace-pre-line text-body-sm">{event.note}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** Staff history: every event, internal notes marked. */
export function StaffTimeline({ events }: { events: ComplaintStaffEventDto[] }) {
  return (
    <ol className="space-y-3 border-l border-line pl-4">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span
            aria-hidden
            className={cn(
              'absolute -left-[21px] top-1.5 size-2.5 rounded-full',
              event.visibleToTourist ? 'bg-primary' : 'bg-warn',
            )}
          />
          <p className="flex flex-wrap items-center gap-x-2 text-label">
            {COMPLAINT_ACTION_LABEL[event.action]}
            {event.toStatus && event.fromStatus !== event.toStatus ? (
              <span className="font-normal text-muted">
                → {COMPLAINT_STAFF_STATUS[event.toStatus].label}
              </span>
            ) : null}
            {!event.visibleToTourist ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-warn/14 px-2 text-caption text-warn">
                <Lock aria-hidden className="size-3" />
                Internal
              </span>
            ) : null}
          </p>
          <p className="text-caption text-muted">
            {event.actor ? `${event.actor.name} (${event.actor.role.toLowerCase()})` : 'System'} ·{' '}
            {formatDateTime(event.at)}
          </p>
          {event.note ? (
            <p className="mt-1 whitespace-pre-line text-body-sm">{event.note}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

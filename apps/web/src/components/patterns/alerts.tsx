import { CircleAlert, Info, TriangleAlert } from '@/components/ui/icons';
import type { SpotAlertDto } from '@coastline/api-contracts';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { translate, type Language } from '@/lib/i18n';

const STYLE = {
  INFO: { box: 'border-info/30 bg-info/6', icon: Info, iconClass: 'text-info' },
  CAUTION: { box: 'border-warn/40 bg-warn/8', icon: CircleAlert, iconClass: 'text-warn' },
  DANGER: { box: 'border-danger/40 bg-danger/8', icon: TriangleAlert, iconClass: 'text-danger' },
} as const;

/**
 * One alert: label + icon + text, never colour alone. The severity label and dates follow the
 * visitor's language; the title and body are shown as the operator or desk wrote them.
 */
export function AlertBanner({
  alert,
  className,
  lang = 'en',
}: {
  alert: SpotAlertDto;
  className?: string;
  lang?: Language;
}) {
  const style = STYLE[alert.severity];
  const Icon = style.icon;
  const label = translate(lang, `alert.${alert.severity}`);
  return (
    <div
      role={alert.severity === 'DANGER' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-2xl border px-4 py-3 backdrop-blur-xl shadow-[inset_0_1px_0_var(--glass-rim)]',
        style.box,
        className,
      )}
    >
      <Icon aria-hidden className={cn('mt-0.5 size-5 flex-none', style.iconClass)} />
      <div className="min-w-0 break-words text-body-sm">
        <p className="text-label">
          <span className="sr-only">{label}: </span>
          {alert.title}
        </p>
        {alert.body ? <p className="text-muted">{alert.body}</p> : null}
        {alert.endsAt ? (
          <p className="text-caption text-muted">
            {translate(lang, 'common.until', { time: formatDateTime(alert.endsAt, lang) })}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function AlertList({
  alerts,
  className,
  lang = 'en',
}: {
  alerts: SpotAlertDto[];
  className?: string;
  lang?: Language;
}) {
  if (alerts.length === 0) return null;
  return (
    <div className={cn('space-y-2', className)}>
      {alerts.map((alert) => (
        <AlertBanner key={alert.id} alert={alert} lang={lang} />
      ))}
    </div>
  );
}

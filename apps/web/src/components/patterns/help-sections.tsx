import { Flag, PackageSearch, Phone, Siren } from '@/components/ui/icons';
import type { EmergencyContactDto } from '@coastline/api-contracts';
import { cn } from '@/lib/cn';
import { localizeDigits } from '@/lib/format';
import { localizedName, translate, type Language } from '@/lib/i18n';
import { RowLink } from './spot-hub-sections';

/** Used when a destination has no numbers entered yet. */
export const NATIONAL_EMERGENCY: EmergencyContactDto = {
  label: 'National emergency service',
  labelBn: 'জাতীয় জরুরি সেবা',
  phone: '999',
  kind: 'NATIONAL',
};

function telHref(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, '')}`;
}

/** Public numbers entered by the operator, each with a call button. */
export function EmergencyContacts({
  contacts,
  lang = 'en',
}: {
  contacts?: EmergencyContactDto[];
  lang?: Language;
}) {
  const list = contacts && contacts.length > 0 ? contacts : [NATIONAL_EMERGENCY];
  return (
    <ul className="space-y-2">
      {list.map((contact) => {
        const primary = contact.kind === 'NATIONAL';
        const name = localizedName(contact, lang);
        // The other language's name helps when showing the screen to someone else.
        const other = lang === 'bn' ? contact.label : contact.labelBn;
        return (
          <li key={`${contact.kind}-${contact.phone}`}>
            <a
              href={telHref(contact.phone)}
              className={cn(
                'flex min-h-20 items-center gap-4 rounded-2xl border px-4 py-3 transition-colors',
                primary
                  ? 'border-danger/35 bg-[var(--danger-deep)] text-white hover:border-danger/60'
                  : 'glass-tile hover:bg-[var(--glass-tile-hover)]',
              )}
            >
              <span
                className={cn(
                  'grid size-12 flex-none place-items-center rounded-full',
                  primary ? 'bg-danger text-white' : 'bg-primary-soft text-primary',
                )}
              >
                <Phone aria-hidden className="size-6" />
              </span>
              <span className="min-w-0 flex-1 break-words">
                <span className="block text-title-sm tabular">
                  {translate(lang, 'common.call', { phone: localizeDigits(contact.phone, lang) })}
                </span>
                <span
                  className={cn('block text-body-sm', primary ? 'text-white/80' : 'text-muted')}
                >
                  {name}
                  {other && other !== name ? (
                    <>
                      {' · '}
                      <span lang={lang === 'bn' ? 'en' : 'bn'}>{other}</span>
                    </>
                  ) : null}
                </span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** "Need help?" block for destination and spot hubs. */
export function HelpShortcuts({ lang = 'en' }: { lang?: Language }) {
  const m = (key: Parameters<typeof translate>[1]) => translate(lang, key);
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <RowLink
        href="/help/emergency"
        icon={Siren}
        title={m('help.emergency')}
        body={m('help.emergencyBody')}
        tone="danger"
      />
      <RowLink
        href="/help/lost-found"
        icon={PackageSearch}
        title={m('help.lostFound')}
        body={m('help.lostFoundBody')}
      />
      <RowLink
        href="/help/complaints/new"
        icon={Flag}
        title={m('help.report')}
        body={m('help.reportBody')}
      />
    </div>
  );
}

export function NoDispatchNote({ lang = 'en' }: { lang?: Language }) {
  return <p className="text-body-sm text-muted">{translate(lang, 'emergency.noDispatch')}</p>;
}

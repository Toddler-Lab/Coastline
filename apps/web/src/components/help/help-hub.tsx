import { CANCEL_CUTOFF_MINUTES, type EmergencyContactDto } from '@coastline/api-contracts';
import { ChevronDown } from '@/components/ui/icons';
import { HelpMenu } from '@/components/patterns/help-drawer';
import { EmergencyContacts, NoDispatchNote } from '@/components/patterns/help-sections';
import { translate, type Language, type MessageKey } from '@/lib/i18n';

const FAQ: Array<{ q: MessageKey; a: MessageKey }> = [
  { q: 'help.faq.ticket.q', a: 'help.faq.ticket.a' },
  { q: 'help.faq.cancel.q', a: 'help.faq.cancel.a' },
  { q: 'help.faq.prices.q', a: 'help.faq.prices.a' },
  { q: 'help.faq.payment.q', a: 'help.faq.payment.a' },
  { q: 'help.faq.times.q', a: 'help.faq.times.a' },
];

/**
 * The one help hub (design.md §5.2, §7.12; build checklist 44.5): emergency numbers, the help
 * flows, the no-dispatch note and answers. `/help` renders it national; `/d/[d]/help` and
 * `/d/[d]/s/[s]/help` scope it to the place, so its flows open for that destination or spot.
 */
export function HelpHub({
  lang,
  place,
  contacts,
}: {
  lang: Language;
  place?: { destination: string; spot?: string; name: string };
  contacts?: EmergencyContactDto[];
}) {
  const m = (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  return (
    <div className="space-y-8">
      {place ? (
        <h2 className="text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]">
          {lang === 'bn' ? `${place.name}-এ সহায়তা` : `Help at ${place.name}`}
        </h2>
      ) : null}

      <section aria-label={m('help.hotlines')} className="space-y-3">
        <EmergencyContacts contacts={contacts} lang={lang} />
        <NoDispatchNote lang={lang} />
      </section>

      <HelpMenu scope={place ? { destination: place.destination, spot: place.spot } : undefined} />

      <section aria-labelledby="faq-title">
        <h2 id="faq-title" className="mb-4 text-title text-ink">
          {m('help.faq')}
        </h2>
        <div className="space-y-3">
          {FAQ.map((item) => (
            <details
              key={item.q}
              className="group rounded-md bg-surface p-4 shadow-1 ring-1 ring-line"
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-label text-ink">
                {m(item.q)}
                <ChevronDown
                  aria-hidden
                  className="size-4 flex-none text-muted transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="mt-2.5 text-body-sm text-muted">
                {m(item.a, { minutes: CANCEL_CUTOFF_MINUTES })}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

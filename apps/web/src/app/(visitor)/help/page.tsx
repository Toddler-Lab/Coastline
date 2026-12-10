import type { Metadata } from 'next';
import { CANCEL_CUTOFF_MINUTES } from '@coastline/api-contracts';
import { ChevronDown, Phone } from '@/components/ui/icons';
import { HelpMenu } from '@/components/patterns/help-drawer';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { getI18n } from '@/lib/i18n-server';
import { translate, type MessageKey } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'help.title') };
}

const FAQ: Array<{ q: MessageKey; a: MessageKey }> = [
  { q: 'help.faq.ticket.q', a: 'help.faq.ticket.a' },
  { q: 'help.faq.cancel.q', a: 'help.faq.cancel.a' },
  { q: 'help.faq.prices.q', a: 'help.faq.prices.a' },
  { q: 'help.faq.payment.q', a: 'help.faq.payment.a' },
  { q: 'help.faq.times.q', a: 'help.faq.times.a' },
];

export default async function HelpPage() {
  const { m } = await getI18n();
  return (
    <div className="page max-w-3xl pb-24">
      <PageHeader
        title={m('help.title')}
        subtitle={m('help.subtitle')}
        backHref="/"
        backLabel={m('common.backToExplore')}
        className="lg:pt-6"
      />

      {/* Emergency banner */}
      <div className="mt-4 rounded-lg bg-danger-soft p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-11 flex-none place-items-center rounded-sm bg-surface text-danger">
              <Phone className="size-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-danger">{m('help.hotlines')}</h3>
              <p className="text-xs text-fg">{m('help.hotlinesBody')}</p>
            </div>
          </div>
          <a
            href="tel:999"
            className="inline-flex min-h-11 items-center rounded-full bg-danger px-4 py-2 text-xs font-bold text-on-primary shadow-1 transition-[filter] hover:brightness-110"
          >
            {m('help.call999')}
          </a>
        </div>
      </div>

      <div className="mt-6">
        <HelpMenu />
      </div>

      <section aria-labelledby="faq-title" className="mt-10">
        <h2 id="faq-title" className="mb-4 text-lg font-bold text-fg">
          {m('help.faq')}
        </h2>
        <div className="space-y-3">
          {FAQ.map((item) => (
            <details
              key={item.q}
              className="bg-surface shadow-1 ring-1 ring-line group rounded-2xl p-4"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-sm text-fg">
                {m(item.q)}
                <ChevronDown
                  aria-hidden
                  className="size-4 flex-none text-muted transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="mt-2.5 text-xs text-muted leading-relaxed">
                {m(item.a, { minutes: CANCEL_CUTOFF_MINUTES })}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

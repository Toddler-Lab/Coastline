'use client';
import { NavLink } from '@/components/ui/progress-line';

import { buttonClass } from '@/components/ui/button';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { HelpHub } from '@/components/help/help-hub';

export function DestinationSupport({
  destination,
  lang,
  section,
}: {
  destination: DestinationDetailDto;
  lang: 'en' | 'bn';
  section?: 'know' | 'help';
}) {
  const name = lang === 'bn' ? destination.nameBn || destination.name : destination.name;
  const title =
    section === 'help'
      ? lang === 'bn'
        ? `${name}-এ সহায়তা`
        : `Help in ${name}`
      : lang === 'bn'
        ? `${name} সম্পর্কে`
        : `About ${name}`;
  return (
    <section className="py-6 sm:py-8">
      <div className="space-y-6">
        <h2 className="text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]">
          {title}
        </h2>
        {section !== 'help' && (
          <div className="grid gap-4 md:grid-cols-3">
            {[
              [
                lang === 'bn' ? 'পরিচিতি' : 'About',
                destination.content.about || destination.description,
              ],
              [lang === 'bn' ? 'সেরা সময়' : 'Best time', destination.content.bestTime],
              [lang === 'bn' ? 'যাতায়াত' : 'Getting there', destination.content.gettingThere],
            ].map(([title, body]) => (
              <article key={title} className="bg-surface shadow-1 ring-1 ring-line rounded-2xl p-5">
                <h3 className="mb-3 font-bold">{title}</h3>
                <p className="whitespace-pre-line text-muted">
                  {body ||
                    (lang === 'bn'
                      ? 'তথ্য এখনও যোগ করা হয়নি।'
                      : 'Information has not been added yet.')}
                </p>
              </article>
            ))}
          </div>
        )}
        {section === 'help' && (
          <HelpHub
            lang={lang}
            hideHeading
            place={{
              destination: destination.slug,
              name,
            }}
            contacts={destination.emergencyContacts}
          />
        )}
        {section !== 'help' ? (
          <NavLink pendingStyle="button" href="/destinations" className={buttonClass('secondary')}>
            {lang === 'bn' ? 'সব গন্তব্য' : 'All destinations'}
          </NavLink>
        ) : null}
      </div>
    </section>
  );
}

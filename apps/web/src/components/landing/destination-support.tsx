'use client';

import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { EmergencyContacts, NoDispatchNote } from '@/components/patterns/help-sections';

export function DestinationSupport({
  destination,
  lang,
  section,
}: {
  destination: DestinationDetailDto;
  lang: 'en' | 'bn';
  section?: 'know' | 'help';
}) {
  return (
    <section className="px-5 py-8 sm:px-8 sm:py-10">
      <div className="space-y-6">
        <h2 className="text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]">
          {lang === 'bn' ? destination.nameBn || destination.name : destination.name}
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
          <>
            <EmergencyContacts contacts={destination.emergencyContacts} lang={lang} />
            <NoDispatchNote lang={lang} />
            <Link
              href={`/help/emergency?destination=${destination.slug}`}
              className={buttonClass()}
            >
              {lang === 'bn' ? 'কাছাকাছি জরুরি সহায়তা' : 'Nearby emergency help'}
            </Link>
          </>
        )}
        <Link href="/destinations" className={buttonClass('secondary')}>
          {lang === 'bn' ? 'সব গন্তব্য' : 'All destinations'}
        </Link>
      </div>
    </section>
  );
}

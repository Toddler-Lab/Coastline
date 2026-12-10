'use client';

import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { DistrictMap } from './district-map';
import { useState } from 'react';
import { NavLink } from '@/components/ui/progress-line';
import { buttonClass } from '@/components/ui/button';

export function DestinationsSection({
  lang = 'en',
  destinations = [],
}: {
  lang?: 'en' | 'bn';
  destinations?: DestinationSummaryDto[];
}) {
  const [view, setView] = useState<'list' | 'map'>('map');
  return (
    <section className="px-5 py-8 sm:px-8 sm:py-10" id="destinations">
      <div>
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-line">
          <div>
            <p className="text-caption font-semibold text-primary">
              {lang === 'bn' ? 'বাংলাদেশের গন্তব্য অঞ্চল' : 'Destinations of Bangladesh'}
            </p>
            <h2 className="mt-1 text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]">
              <span>
                {lang === 'bn' ? 'বাংলাদেশের গন্তব্যগুলো,' : 'Destinations across Bangladesh,'}
              </span>{' '}
              <span>{lang === 'bn' ? 'আপনার গন্তব্য বেছে নিন।' : 'choose where you land.'}</span>
            </h2>
          </div>
          <p className="max-w-md text-body-sm text-muted">
            {lang === 'bn'
              ? 'নিচের যেকোনো অঞ্চলে ক্লিক করে সেখানকার সৈকত, হ্রদ, পাহাড় ও স্পটগুলো অন্বেষণ করুন এবং সরাসরি বুকিংয়ে প্রবেশ করুন।'
              : 'Select a regional territory to drop into its local spots, stays, beach sunbeds, dining, and scenic viewpoints.'}
          </p>
        </div>

        <div
          className="mt-6 flex gap-2"
          aria-label={lang === 'bn' ? 'দেখার ধরন' : 'Destination view'}
        >
          <button
            className={buttonClass('secondary')}
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            {lang === 'bn' ? 'তালিকা' : 'List'}
          </button>
          <button
            className={buttonClass('secondary')}
            aria-pressed={view === 'map'}
            onClick={() => setView('map')}
          >
            {lang === 'bn' ? 'ম্যাপ' : 'Map'}
          </button>
        </div>
        {view === 'map' && <DistrictMap destinations={destinations} lang={lang} />}
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {destinations.map((d) => (
            <li key={d.slug}>
              <NavLink
                href={`/d/${d.slug}`}
                veil
                className="relative block overflow-hidden rounded-lg bg-surface p-5 shadow-1 ring-1 ring-line transition-shadow hover:shadow-2"
              >
                <h3 className="text-xl font-bold">{lang === 'bn' ? d.nameBn || d.name : d.name}</h3>
                {view === 'list' && <p className="mt-2 text-sm text-muted">{d.tagline}</p>}
              </NavLink>
            </li>
          ))}
        </ul>
        {!destinations.length && (
          <p className="mt-6 text-muted">
            {lang === 'bn'
              ? 'গন্তব্য লোড করা যায়নি। আবার চেষ্টা করুন।'
              : 'No destinations are available. Please try again.'}
          </p>
        )}
      </div>
    </section>
  );
}

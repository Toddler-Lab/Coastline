'use client';

import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { DistrictMap } from './district-map';
import { useState } from 'react';
import Link from 'next/link';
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
    <section className="dl-sec py-16 md:py-24" id="destinations">
      <div className="dl-wrap">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-line/60">
          <div>
            <div className="dl-eyebrow">
              {lang === 'bn' ? 'বাংলাদেশের গন্তব্য অঞ্চল' : 'Destinations of Bangladesh'}
            </div>
            <h2 className="dl-h2 mb-0">
              <span>
                {lang === 'bn' ? 'বাংলাদেশের গন্তব্যগুলো,' : 'Destinations across Bangladesh,'}
              </span>{' '}
              <span className="serif">
                {lang === 'bn' ? 'আপনার গন্তব্য বেছে নিন।' : 'choose where you land.'}
              </span>
            </h2>
          </div>
          <p className="dl-lead max-w-md text-sm text-muted mb-0">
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
              <Link href={`/d/${d.slug}`} className="glass-card block rounded-2xl p-5">
                <h3 className="text-xl font-bold">{lang === 'bn' ? d.nameBn || d.name : d.name}</h3>
                {view === 'list' && <p className="mt-2 text-sm text-muted">{d.tagline}</p>}
              </Link>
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

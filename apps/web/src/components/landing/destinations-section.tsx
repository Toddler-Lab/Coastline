'use client';

import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { DistrictMap } from './district-map';

export function DestinationsSection({
  lang = 'en',
  destinations = [],
}: {
  lang?: 'en' | 'bn';
  destinations?: DestinationSummaryDto[];
}) {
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

        <DistrictMap destinations={destinations} lang={lang} />
      </div>
    </section>
  );
}

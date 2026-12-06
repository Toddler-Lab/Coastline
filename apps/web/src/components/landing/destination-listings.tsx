'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Compass, Hotel, Utensils } from '@/components/ui/icons';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import type { InventoryResult } from '@/lib/places-server';
import type { DroneDestination } from '@/lib/scenic-places-data';
import { CardRow, CardRowItem } from '@/components/patterns/spot-hub-sections';
import { HotelCard, VenueCard } from '@/components/patterns/listing-cards';
import { ActivityCard } from '@/components/activities/activity-card';
import { getActivitiesForDestination } from '@/lib/activities-data';

export interface DestinationListingsProps {
  destination: DestinationDetailDto;
  droneDest: DroneDestination;
  inventory: InventoryResult;
  selectedFilterSpot: string;
  onSelectFilterSpot: (spotSlug: string) => void;
  lang: 'en' | 'bn';
}

export function DestinationListings({
  destination,
  droneDest,
  inventory,
  selectedFilterSpot,
  onSelectFilterSpot,
  lang,
}: DestinationListingsProps) {
  const spotName = (spotSlug: string | null) =>
    destination.spots.find((spot) => spot.slug === spotSlug)?.name;

  const filteredHotels =
    selectedFilterSpot === 'all'
      ? inventory.hotels
      : inventory.hotels.filter(
          (h) =>
            h.spotSlug &&
            (h.spotSlug === selectedFilterSpot ||
              h.spotSlug.includes(selectedFilterSpot) ||
              selectedFilterSpot.includes(h.spotSlug)),
        );

  const filteredVenues =
    selectedFilterSpot === 'all'
      ? inventory.venues
      : inventory.venues.filter((v) => {
          if (!v.beachPointCode) return false;
          const code = v.beachPointCode.toLowerCase();
          return selectedFilterSpot.toLowerCase().includes(code);
        });

  const destActivities = getActivitiesForDestination(destination.slug);
  const filteredActivities =
    selectedFilterSpot === 'all'
      ? destActivities
      : destActivities.filter(
          (a) =>
            a.spotSlug === selectedFilterSpot ||
            a.spotSlug.includes(selectedFilterSpot) ||
            selectedFilterSpot.includes(a.spotSlug),
        );

  const spotsWithInventory = (
    destination.spots.length > 0 ? destination.spots : droneDest.spots
  ).map((s) => ('slug' in s ? s.slug : s.id));

  return (
    <section className="dl-sec" id="list" style={{ paddingTop: '10px' }}>
      <div className="dl-wrap">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <div className="dl-eyebrow" style={{ color: 'var(--accent)' }}>
              {lang === 'bn'
                ? `${destination.nameBn || destination.name}-এ জনপ্রিয় লিস্টিং`
                : `Book in ${destination.name}`}
            </div>
            <h2 className="dl-h2" style={{ marginBottom: 0 }}>
              {lang === 'bn' ? 'হোটেল ও' : 'Stays &'}{' '}
              <span className="serif" style={{ color: 'var(--accent)' }}>
                {lang === 'bn' ? 'খাবার স্থান।' : 'dining.'}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted mr-1">
              {lang === 'bn' ? 'স্পট অনুযায়ী ফিল্টার:' : 'Filter by spot:'}
            </span>
            <button
              type="button"
              onClick={() => onSelectFilterSpot('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedFilterSpot === 'all'
                  ? 'bg-action-bg text-action-fg shadow-sm'
                  : 'glass-tile text-muted hover:border-primary/50 hover:text-fg'
              }`}
            >
              {lang === 'bn' ? 'সকল স্পট' : 'All Spots'}
            </button>
            {spotsWithInventory.map((sSlug) => {
              const sName =
                destination.spots.find((s) => s.slug === sSlug)?.name ||
                droneDest.spots.find((s) => s.id === sSlug)?.name ||
                sSlug;
              return (
                <button
                  key={sSlug}
                  type="button"
                  onClick={() => onSelectFilterSpot(sSlug)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    selectedFilterSpot === sSlug
                      ? 'bg-action-bg text-action-fg shadow-sm'
                      : 'glass-tile text-muted hover:border-primary/50 hover:text-fg'
                  }`}
                >
                  {sName}
                </button>
              );
            })}
          </div>
        </div>

        <div id="stays" style={{ marginTop: '28px' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-title font-bold text-fg flex flex-wrap items-center gap-2">
              <Hotel className="size-5 text-primary flex-none" />
              <span>
                {lang === 'bn'
                  ? 'হোটেল ও রিসোর্ট'
                  : destination.slug === 'coxs-bazar'
                    ? 'Popular stays & resorts'
                    : `Stays in ${destination.name}`}
              </span>
              <span className="text-xs font-normal text-muted">
                ({filteredHotels.length} {lang === 'bn' ? 'উপলব্ধ' : 'available'})
              </span>
            </h3>
            <Link
              href={`/d/${destination.slug}/stay`}
              className="text-label text-primary hover:underline inline-flex items-center gap-1 flex-none"
            >
              <span>{lang === 'bn' ? 'সবগুলো হোটেল দেখুন' : 'See all stays'}</span>
              <ChevronRight className="size-4" />
            </Link>
          </div>
          {filteredHotels.length > 0 ? (
            <CardRow label="Popular stays">
              {filteredHotels.slice(0, 6).map((hotel) => (
                <CardRowItem key={hotel.id}>
                  <HotelCard hotel={hotel} spotName={spotName(hotel.spotSlug)} lang={lang} />
                </CardRowItem>
              ))}
            </CardRow>
          ) : (
            <div className="glass-tile rounded-2xl p-5 text-sm text-muted">
              {selectedFilterSpot !== 'all'
                ? lang === 'bn'
                  ? 'নির্বাচিত স্পটে এই মুহূর্তে কোনো হোটেল পাওয়া যায়নি। সব স্পট দেখুন।'
                  : 'No stays matched this spot filter. Try viewing all spots.'
                : lang === 'bn'
                  ? `${destination.nameBn || destination.name}-এ নতুন হোটেল ও ইকো-কটেজ শীঘ্রই যুক্ত হচ্ছে।`
                  : `Stays in ${destination.name} are being onboarded. Browse spots above or explore Cox's Bazar stays.`}
            </div>
          )}
        </div>

        <div id="dining" style={{ marginTop: '40px' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-title font-bold text-fg flex flex-wrap items-center gap-2">
              <Utensils className="size-5 text-sun flex-none" />
              <span>
                {lang === 'bn'
                  ? 'স্থানীয় খাবার ও রেস্তোরাঁ'
                  : destination.slug === 'coxs-bazar'
                    ? 'Places to eat & seafood'
                    : `Local dining in ${destination.name}`}
              </span>
              <span className="text-xs font-normal text-muted">
                ({filteredVenues.length} {lang === 'bn' ? 'উপলব্ধ' : 'places'})
              </span>
            </h3>
            <Link
              href={`/d/${destination.slug}/food`}
              className="text-label text-primary hover:underline inline-flex items-center gap-1 flex-none"
            >
              <span>{lang === 'bn' ? 'সবগুলো খাবার স্থান দেখুন' : 'See all dining'}</span>
              <ChevronRight className="size-4" />
            </Link>
          </div>
          {filteredVenues.length > 0 ? (
            <CardRow label="Places to eat">
              {filteredVenues.slice(0, 6).map((venue) => (
                <CardRowItem key={venue.id}>
                  <VenueCard venue={venue} lang={lang} />
                </CardRowItem>
              ))}
            </CardRow>
          ) : (
            <div className="glass-tile rounded-2xl p-5 text-sm text-muted">
              {selectedFilterSpot !== 'all'
                ? lang === 'bn'
                  ? 'নির্বাচিত স্পটে এই মুহূর্তে কোনো খাবার স্থান পাওয়া যায়নি।'
                  : 'No dining venues matched this spot filter. Try viewing all spots.'
                : lang === 'bn'
                  ? `${destination.nameBn || destination.name}-এ স্থানীয় রেস্তোরাঁ শীঘ্রই যুক্ত হচ্ছে।`
                  : `Local dining kitchens in ${destination.name} are onboarding soon.`}
            </div>
          )}
        </div>

        <div id="activities" style={{ marginTop: '40px' }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-title font-bold text-fg flex flex-wrap items-center gap-2">
              <Compass className="size-5 text-primary flex-none" />
              <span>
                {lang === 'bn'
                  ? 'অ্যাক্টিভিটি ও অভিজ্ঞতা'
                  : `Activities & rides in ${destination.name}`}
              </span>
              <span className="text-xs font-normal text-muted">
                ({filteredActivities.length} {lang === 'bn' ? 'উপলব্ধ' : 'experiences'})
              </span>
            </h3>
            <Link
              href={`/d/${destination.slug}/activities`}
              className="text-label text-primary hover:underline inline-flex items-center gap-1 flex-none"
            >
              <span>{lang === 'bn' ? 'সব অ্যাক্টিভিটি দেখুন' : 'Explore all activities'}</span>
              <ChevronRight className="size-4" />
            </Link>
          </div>
          {filteredActivities.length > 0 ? (
            <CardRow label="Activities and rides">
              {filteredActivities.slice(0, 6).map((activity, idx) => (
                <CardRowItem key={activity.slug}>
                  <ActivityCard activity={activity} index={idx} />
                </CardRowItem>
              ))}
            </CardRow>
          ) : (
            <div className="glass-tile rounded-2xl p-5 text-sm text-muted">
              {lang === 'bn'
                ? 'নির্বাচিত স্পটে এই মুহূর্তে কোনো অ্যাক্টিভিটি পাওয়া যায়নি।'
                : 'No activities matched this spot filter. Try viewing all spots.'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

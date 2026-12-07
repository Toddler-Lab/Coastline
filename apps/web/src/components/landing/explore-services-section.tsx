'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { ArrowRight, MapPin, Navigation } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import { getLiveServices, getPreviewServices, type ServiceKey } from '@/lib/services';
import {
  SpotlightCard,
  StaggerGrid,
  StaggerItem,
  TIDAL_SPRING,
} from '@/components/motion/primitives';

type ShowcaseDetails = {
  en: { description: string; features: string[] };
  bn: { description: string; features: string[] };
};

const SERVICE_DETAILS: Partial<Record<ServiceKey, ShowcaseDetails>> = {
  stay: {
    en: {
      description: 'Hotels and resorts with room-type comparison and date selection.',
      features: ['Compare properties and room types', 'Keep reservations synced in Trips'],
    },
    bn: {
      description: 'হোটেল ও রিসোর্টের রুমের ধরন তুলনা ও তারিখ অনুযায়ী বুকিং।',
      features: ['হোটেল ও রুমের ধরন তুলনা', 'ট্রিপে রিজার্ভেশনের তথ্য'],
    },
  },
  food: {
    en: {
      description: 'Reserve a table at local venues or order delivery to your sunbed.',
      features: ['Explore venues and menus', 'Order delivery to a booked sunbed'],
    },
    bn: {
      description: 'রেস্তোরাঁয় টেবিল রিজার্ভ করুন অথবা বুক করা সানবেডে খাবার আনান।',
      features: ['রেস্তোরাঁ ও মেনু দেখা', 'বুক করা সানবেডে খাবার ডেলিভারি'],
    },
  },
  sunbeds: {
    en: {
      description: 'Hourly beach sunbed reservations picked straight from the beach map.',
      features: ['Explore beach points on the map', 'Choose a sunbed, date and hours'],
    },
    bn: {
      description: 'মানচিত্র দেখে ঘণ্টা হিসেবে বিচ সানবেড রিজার্ভ করুন।',
      features: ['মানচিত্রে বিচ পয়েন্ট দেখা', 'সানবেড, তারিখ ও সময় নির্বাচন'],
    },
  },
  activities: {
    en: {
      description: 'Rentals, local experiences and attraction passes in one catalogue.',
      features: ['Browse activities by destination', 'Review schedules and booking options'],
    },
    bn: {
      description: 'একটি ক্যাটালগেই গন্তব্যের নানা অভিজ্ঞতা, ভাড়া ও পাস খুঁজুন।',
      features: ['গন্তব্য অনুযায়ী অ্যাক্টিভিটি', 'সময়সূচি ও বুকিংয়ের বিকল্প'],
    },
  },
  rides: {
    en: {
      description: 'Bike, TomTom, car, Hiace & Jeep hire — compare offers or share a route.',
      features: ['Request a ride and compare offers', 'Attach a planned Tour Planner route'],
    },
    bn: {
      description: 'বাইক, টমটম, কার, হাইএস ও জিপ ভাড়া—অফার তুলনা ও রুট শেয়ার।',
      features: ['রাইডের অনুরোধ ও অফার তুলনা', 'ভাড়া করা গাড়ির সাথে রুট শেয়ার'],
    },
  },
  boats: {
    en: {
      description: 'Boat trips and charter hire options listed for coastal and lake spots.',
      features: ['Discover available boat departures', 'Review trip details and capacity'],
    },
    bn: {
      description: 'সমুদ্র ও হ্রদের স্পটে তালিকাভুক্ত নৌভ্রমণ ও নৌকা ভাড়ার সুযোগ।',
      features: ['নৌভ্রমণের সময়সূচি খোঁজা', 'ভ্রমণের তথ্য ও ধারণক্ষমতা'],
    },
  },
  tours: {
    en: {
      description: 'Guided outings and organised local experiences across destinations.',
      features: ['Browse listed guided tours', 'Check available dates and slots'],
    },
    bn: {
      description: 'গাইডেড ট্যুর ও আয়োজিত অভিজ্ঞতার মাধ্যমে গন্তব্যকে জানুন।',
      features: ['তালিকাভুক্ত ট্যুর দেখা', 'উপলভ্য তারিখ ও স্লট'],
    },
  },
  tickets: {
    en: {
      description: 'Park and attraction entry passes with QR tickets stored in Trips.',
      features: ['Explore ticketed parks and sites', 'Keep entry QR tickets in Trips'],
    },
    bn: {
      description: 'পার্ক ও দর্শনীয় স্থানের প্রবেশ পাস, কিউআর টিকিটসহ ট্রিপে সংরক্ষিত।',
      features: ['টিকিটযুক্ত পার্ক ও স্থান দেখা', 'ট্রিপে কিউআর টিকিট রাখা'],
    },
  },
  photographers: {
    en: {
      description: 'Browse portfolios, book packages, or compare sealed bids on your brief.',
      features: ['Explore portfolios and packages', 'Post a request & compare sealed bids'],
    },
    bn: {
      description: 'পোর্টফোলিও দেখে প্যাকেজ বুক করুন অথবা গোপন বিড তুলনা করুন।',
      features: ['পোর্টফোলিও ও প্যাকেজ দেখা', 'অনুরোধ পোস্ট ও গোপন বিড তুলনা'],
    },
  },
};

export function ExploreServicesSection({
  lang,
  destinations = [],
  liteMode = false,
}: {
  lang: 'en' | 'bn';
  destinations?: DestinationSummaryDto[];
  liteMode?: boolean;
}) {
  const services = [...getLiveServices(), ...getPreviewServices()];
  const destList =
    destinations.length > 0
      ? destinations.map((d) => ({ slug: d.slug, name: d.name, nameBn: d.nameBn }))
      : [{ slug: 'coxs-bazar', name: "Cox's Bazar", nameBn: 'কক্সবাজার' }];

  const [selectedSlug, setSelectedSlug] = useState(destList[0]?.slug ?? 'coxs-bazar');
  const activeDest = destList.find((d) => d.slug === selectedSlug) ?? destList[0]!;
  const activeDestLabel = lang === 'bn' && activeDest.nameBn ? activeDest.nameBn : activeDest.name;

  return (
    <section
      id="services"
      aria-labelledby="explore-services-heading"
      className="px-5 py-8 sm:px-8 sm:py-10"
    >
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-caption font-semibold uppercase tracking-[0.14em] text-primary">
            {lang === 'bn' ? 'কোস্টলাইনের সেবাসমূহ' : 'Coastline services'}
          </p>
          <h2 id="explore-services-heading" className="mt-1 text-h2 font-bold text-fg">
            {lang === 'bn'
              ? 'গন্তব্য বেছে সেবা অন্বেষণ করুন'
              : 'Explore services by destination'}
          </h2>
          <p className="mt-2 text-body-sm text-muted">
            {lang === 'bn'
              ? 'নিচ থেকে একটি গন্তব্য নির্বাচন করুন এবং সরাসরি সেই গন্তব্যের সেবায় প্রবেশ করুন।'
              : 'Select a destination below to jump straight into its stays, dining, sunbeds, rides, and experiences.'}
          </p>
        </div>

        {/* Destination switcher pills */}
        <div
          role="group"
          aria-label={lang === 'bn' ? 'গন্তব্য নির্বাচন' : 'Select destination for services'}
          className="flex flex-wrap gap-2"
        >
          {destList.map((dest) => {
            const active = dest.slug === activeDest.slug;
            return (
              <button
                key={dest.slug}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedSlug(dest.slug)}
                className={cn(
                  'relative inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-caption font-semibold transition-colors',
                  active
                    ? 'border-transparent text-on-primary'
                    : 'border-line bg-surface-alt/70 text-fg hover:border-primary/50 hover:bg-surface-alt',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="services-dest-pill"
                    transition={TIDAL_SPRING}
                    className="absolute inset-0 rounded-full bg-primary shadow-sm"
                  />
                ) : null}
                <MapPin aria-hidden className="relative z-10 size-3.5" />
                <span className="relative z-10">
                  {lang === 'bn' && dest.nameBn ? dest.nameBn : dest.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <StaggerGrid
        key={activeDest.slug}
        lite={liteMode}
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        {services.map((service) => {
          const Icon = service.icon;
          const details = SERVICE_DETAILS[service.key]?.[lang];
          return (
            <StaggerItem key={service.key} lite={liteMode}>
              <SpotlightCard
                lift={!liteMode}
                className="glass-card h-full rounded-2xl border border-[var(--glass-edge)] transition-colors hover:border-primary/50"
              >
                <Link
                  href={`/d/${activeDest.slug}/${service.key}`}
                  className="group flex h-full flex-col p-5 sm:p-6"
                >
                  <div className="mb-3.5 flex items-center justify-between gap-3">
                    <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary transition-transform duration-300 group-hover:rotate-3 group-hover:scale-105">
                      <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                    </span>
                    <div className="flex items-center gap-2">
                      {service.status === 'preview' ? (
                        <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-caption font-semibold text-primary">
                          {lang === 'bn' ? 'প্রিভিউ' : 'Preview'}
                        </span>
                      ) : null}
                      <ArrowRight
                        aria-hidden
                        className="size-4 text-muted transition-transform group-hover:translate-x-1 group-hover:text-primary"
                      />
                    </div>
                  </div>
                  <h3 className="text-h4 font-semibold text-fg">
                    {lang === 'bn' ? service.labelBn : service.label}{' '}
                    <span className="text-caption font-medium text-muted">· {activeDestLabel}</span>
                  </h3>
                  <p className="mt-1.5 text-body-sm text-muted">
                    {details?.description ?? (lang === 'bn' ? service.blurbBn : service.blurb)}
                  </p>
                  {details ? (
                    <ul className="mt-4 list-disc space-y-1.5 border-t border-[var(--glass-edge)] ps-5 pt-3.5 text-body-sm text-fg marker:text-primary">
                      {details.features.map((feature) => (
                        <li key={feature}>{feature}</li>
                      ))}
                    </ul>
                  ) : null}
                </Link>
              </SpotlightCard>
            </StaggerItem>
          );
        })}
      </StaggerGrid>

      <div className="glass-tile mt-5 flex flex-col gap-4 rounded-2xl border border-primary/25 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <Navigation className="size-5" aria-hidden />
            </span>
            <h3 className="text-h4 font-semibold text-fg">
              {lang === 'bn' ? 'ইন্টারেক্টিভ ট্যুর প্ল্যানার' : 'Interactive Tour Planner'}
            </h3>
          </div>
          <p className="max-w-2xl text-body-sm text-muted">
            {lang === 'bn'
              ? 'তালিকাভুক্ত স্পট ও রেস্তোরাঁ থেকে চেকপয়েন্ট বেছে নিজের রুট সাজান। ম্যাপে স্টপ যোগ করুন, রুট শেয়ার করুন এবং রাইডের সাথে যুক্ত করুন।'
              : 'Build your own itinerary with checkpoints from listed spots and dining venues. Add stops on the map, share your route, and attach it to a ride.'}
          </p>
        </div>
        <Link href="/planner" className={cn(buttonClass('primary'), 'shrink-0')}>
          <span>{lang === 'bn' ? 'প্ল্যানার খুলুন' : 'Open Tour Planner'}</span>
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
    </section>
  );
}

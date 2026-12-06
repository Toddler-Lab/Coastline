'use client';

import React from 'react';
import { Route } from 'lucide-react';
import { getLiveServices, getPreviewServices, type ServiceKey } from '@/lib/services';

type ShowcaseDetails = {
  en: { description: string; features: string[] };
  bn: { description: string; features: string[] };
};

const SERVICE_DETAILS: Partial<Record<ServiceKey, ShowcaseDetails>> = {
  stay: {
    en: {
      description: 'Find a place to unwind, from hotels to resorts at your chosen destination.',
      features: [
        'Compare properties and room types',
        'Choose check-in, check-out and guests',
        'Keep reservation details in Trips',
      ],
    },
    bn: {
      description: 'আপনার পছন্দের গন্তব্যে হোটেল ও রিসোর্টে থাকার ব্যবস্থা খুঁজুন।',
      features: [
        'হোটেল ও রুমের ধরন তুলনা',
        'চেক-ইন, চেক-আউট ও অতিথি নির্বাচন',
        'ট্রিপে রিজার্ভেশনের তথ্য',
      ],
    },
  },
  food: {
    en: {
      description: 'Plan a meal out or enjoy food delivered to your booked sunbed.',
      features: [
        'Explore venues and menus',
        'Reserve a table for your group',
        'Order delivery to a booked sunbed',
      ],
    },
    bn: {
      description: 'রেস্তোরাঁয় খাওয়ার পরিকল্পনা করুন অথবা বুক করা সানবেডে খাবার আনান।',
      features: [
        'রেস্তোরাঁ ও মেনু দেখা',
        'দলের জন্য টেবিল রিজার্ভেশন',
        'বুক করা সানবেডে খাবার ডেলিভারি',
      ],
    },
  },
  sunbeds: {
    en: {
      description: 'Make time by the sea your own with an hourly sunbed reservation.',
      features: [
        'Explore beach points on the map',
        'Choose a sunbed, date and time',
        'View availability before booking',
      ],
    },
    bn: {
      description: 'ঘণ্টা হিসেবে সানবেড রিজার্ভ করে সমুদ্রের পাশে সময় কাটান।',
      features: [
        'মানচিত্রে বিচ পয়েন্ট দেখা',
        'সানবেড, তারিখ ও সময় নির্বাচন',
        'বুকিংয়ের আগে খালি সানবেড দেখা',
      ],
    },
  },
  activities: {
    en: {
      description:
        'Discover experiences that bring a destination to life, with options gathered in one catalogue.',
      features: [
        'Browse activities by destination',
        'Explore rentals, experiences and passes',
        'Review schedules and booking options',
      ],
    },
    bn: {
      description: 'একটি ক্যাটালগেই গন্তব্যের নানা অভিজ্ঞতা ও অ্যাক্টিভিটি খুঁজুন।',
      features: [
        'গন্তব্য অনুযায়ী অ্যাক্টিভিটি',
        'ভাড়া, অভিজ্ঞতা ও পাস দেখা',
        'সময়সূচি ও বুকিংয়ের বিকল্প দেখা',
      ],
    },
  },
  rides: {
    en: {
      description:
        'Arrange transport for your journey, from a local ride to a vehicle for your group.',
      features: [
        'Bike, TomTom, car, Hiace and Jeep hire',
        'Request a ride and compare offers',
        'Share a planned route with your hired ride',
      ],
    },
    bn: {
      description: 'স্থানীয় রাইড থেকে দলের জন্য গাড়ি ভাড়া—যাত্রার পরিবহন খুঁজুন।',
      features: [
        'বাইক, টমটম, কার, হাইএস ও জিপ ভাড়া',
        'রাইডের অনুরোধ ও অফার তুলনা',
        'ভাড়া করা গাড়ির সাথে রুট শেয়ার',
      ],
    },
  },
  boats: {
    en: {
      description:
        'Explore the water with boat trips and hire options listed for your destination.',
      features: [
        'Discover available boat experiences',
        'Review trip details and capacity',
        'Choose from listed schedules or hire options',
      ],
    },
    bn: {
      description: 'গন্তব্যে তালিকাভুক্ত নৌভ্রমণ ও নৌকা ভাড়ার সুযোগ দেখুন।',
      features: [
        'নৌভ্রমণের অভিজ্ঞতা খোঁজা',
        'ভ্রমণের তথ্য ও ধারণক্ষমতা দেখা',
        'তালিকাভুক্ত সময় বা ভাড়ার বিকল্প নির্বাচন',
      ],
    },
  },
  tours: {
    en: {
      description: 'Get to know a destination through guided outings and organised experiences.',
      features: [
        'Browse listed tours',
        'Review duration and group capacity',
        'Check available dates and slots',
      ],
    },
    bn: {
      description: 'গাইডেড ট্যুর ও আয়োজিত অভিজ্ঞতার মাধ্যমে গন্তব্যকে জানুন।',
      features: [
        'তালিকাভুক্ত ট্যুর দেখা',
        'সময়কাল ও দলের ধারণক্ষমতা দেখা',
        'উপলভ্য তারিখ ও স্লট দেখা',
      ],
    },
  },
  tickets: {
    en: {
      description:
        'Plan visits to parks and attractions with entry options in the activity catalogue.',
      features: [
        'Explore ticketed parks and sites',
        'Review entry details and availability',
        'Keep booking tickets together in Trips',
      ],
    },
    bn: {
      description:
        'অ্যাক্টিভিটি ক্যাটালগের প্রবেশের বিকল্প দেখে পার্ক ও দর্শনীয় স্থানে যাওয়ার পরিকল্পনা করুন।',
      features: [
        'টিকিটযুক্ত পার্ক ও স্থান দেখা',
        'প্রবেশের তথ্য ও প্রাপ্যতা দেখা',
        'ট্রিপে বুকিংয়ের টিকিট একসাথে রাখা',
      ],
    },
  },
  photographers: {
    en: {
      description: 'Capture the trip with a photographer whose style and offer suit your plans.',
      features: [
        'Explore portfolios and packages',
        'Post a request and compare sealed bids',
        'Review photo delivery and package details',
      ],
    },
    bn: {
      description: 'আপনার পরিকল্পনার সাথে মানানসই ফটোগ্রাফারের মাধ্যমে ভ্রমণের স্মৃতি ধরে রাখুন।',
      features: [
        'পোর্টফোলিও ও প্যাকেজ দেখা',
        'অনুরোধ পোস্ট ও গোপন বিড তুলনা',
        'ছবি ডেলিভারি ও প্যাকেজের তথ্য দেখা',
      ],
    },
  },
};

/** Informational service showcase; booking starts in destination and service pages. */
export function ExploreServicesSection({ lang }: { lang: 'en' | 'bn' }) {
  const services = [...getLiveServices(), ...getPreviewServices()];

  return (
    <section
      id="services"
      aria-labelledby="explore-services-heading"
      className="px-5 py-8 sm:px-8 sm:py-10"
    >
      <div className="mb-8 max-w-3xl">
        <p className="text-caption font-semibold uppercase tracking-[0.14em] text-primary">
          {lang === 'bn' ? 'কোস্টলাইনের সেবাসমূহ' : 'Coastline services'}
        </p>
        <h2 id="explore-services-heading" className="mt-1 text-h2 font-bold text-fg">
          {lang === 'bn'
            ? 'আপনার ভ্রমণ, আমাদের সেবাসমূহ'
            : 'Everything for your Bangladesh getaway'}
        </h2>
        <p className="mt-3 text-body-sm text-muted">
          {lang === 'bn'
            ? 'থাকা, খাওয়া, ঘুরে দেখা ও যাতায়াত—কোস্টলাইনে কী কী করা যায় এক নজরে জানুন। সেবার প্রাপ্যতা গন্তব্য ও সেবাদাতা অনুযায়ী ভিন্ন হয়।'
            : 'From a place to stay to a day of exploring, see what you can do with Coastline. Availability varies by destination and provider.'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => {
          const Icon = service.icon;
          const details = SERVICE_DETAILS[service.key]?.[lang];
          return (
            <article
              key={service.key}
              className="glass-card rounded-2xl border border-[var(--glass-edge)] p-5 sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                {service.status === 'preview' ? (
                  <span className="rounded-full bg-primary-soft px-2 py-1 text-caption font-semibold text-primary">
                    {lang === 'bn' ? 'প্রিভিউ' : 'Preview'}
                  </span>
                ) : null}
              </div>
              <h3 className="text-h4 font-semibold text-fg">
                {lang === 'bn' ? service.labelBn : service.label}
              </h3>
              <p className="mt-2 text-body-sm text-muted">
                {details?.description ?? (lang === 'bn' ? service.blurbBn : service.blurb)}
              </p>
              {details ? (
                <ul className="mt-4 list-disc space-y-2 border-t border-[var(--glass-edge)] ps-5 pt-4 text-body-sm text-fg marker:text-primary">
                  {details.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>

      <article className="glass-tile mt-4 rounded-2xl border border-primary/25 p-5 sm:p-6">
        <div className="flex items-center gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
            <Route className="size-5" aria-hidden />
          </span>
          <h3 className="text-h4 font-semibold text-fg">
            {lang === 'bn' ? 'ইন্টারেক্টিভ ট্যুর প্ল্যানার' : 'Interactive Tour Planner'}
          </h3>
        </div>
        <p className="mt-3 text-body-sm text-muted">
          {lang === 'bn'
            ? 'তালিকাভুক্ত স্পট ও রেস্তোরাঁ থেকে চেকপয়েন্ট বেছে নিজের রুট সাজান। ম্যাপে স্টপ যোগ করুন, রুট শেয়ার করুন এবং রাইডের অনুরোধ বা ভাড়া করা গাড়ির সাথে যুক্ত করুন।'
            : 'Build your own itinerary with checkpoints from listed spots and dining venues. Add stops on the map, share your route, and attach it to a ride request or hired ride.'}
        </p>
      </article>
    </section>
  );
}

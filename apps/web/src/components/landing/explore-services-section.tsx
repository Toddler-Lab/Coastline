'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from '@/components/ui/icons';
import { Route } from 'lucide-react';
import { getLiveServices, getPreviewServices, serviceHref } from '@/lib/services';

/**
 * Shared service discovery band for Explore (/).
 * Driven by the central service catalogue so live services and badged
 * preview services stay consistent without cluttering the global header.
 */
export function ExploreServicesSection({ lang }: { lang: 'en' | 'bn' }) {
  const liveServices = getLiveServices();
  const previewServices = getPreviewServices().filter((service) => service.key !== 'photographers');

  return (
    <section
      id="services"
      aria-labelledby="explore-services-heading"
      className="px-5 py-8 sm:px-8 sm:py-10"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-caption font-semibold uppercase tracking-[0.14em] text-primary">
            {lang === 'bn' ? 'সেবা অনুযায়ী খুঁজুন' : 'Book by service'}
          </p>
          <h2 id="explore-services-heading" className="mt-1 text-h2 font-bold text-fg">
            {lang === 'bn' ? 'যা এখন বুক করা যাচ্ছে' : 'Ready to book across Bangladesh'}
          </h2>
        </div>
        <Link
          href="/search"
          className="inline-flex items-center gap-1.5 text-label font-semibold text-primary hover:underline"
        >
          {lang === 'bn' ? 'সবগুলো খুঁজুন' : 'Search all'}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {liveServices.map((service) => {
          const Icon = service.icon;
          return (
            <Link
              key={service.key}
              href={serviceHref(service.key)}
              className="group glass-card flex flex-col justify-between gap-4 rounded-2xl border border-[var(--glass-edge)] p-5 transition-all hover:-translate-y-0.5 hover:border-primary/40"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <ArrowRight
                  className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden
                />
              </div>
              <div>
                <h3 className="text-h4 font-semibold text-fg">
                  {lang === 'bn' ? service.labelBn : service.label}
                </h3>
                <p className="mt-1 text-body-sm text-muted">
                  {lang === 'bn' ? service.blurbBn : service.blurb}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {previewServices.length > 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {previewServices.map((service) => {
            const Icon = service.icon;
            return (
              <Link
                key={service.key}
                href={serviceHref(service.key)}
                className="group glass-tile flex items-center justify-between gap-4 rounded-2xl border border-[var(--glass-edge)] px-5 py-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-alt text-fg">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-label font-semibold text-fg">
                        {lang === 'bn' ? service.labelBn : service.label}
                      </h3>
                      <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                        {lang === 'bn' ? 'প্রিভিউ' : 'Preview'}
                      </span>
                    </div>
                    <p className="text-body-sm text-muted">
                      {lang === 'bn' ? service.blurbBn : service.blurb}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                  aria-hidden
                />
              </Link>
            );
          })}
        </div>
      ) : null}

      <div className="mt-4">
        <Link
          href="/planner"
          className="group glass-tile flex flex-col justify-between gap-3 rounded-2xl border border-primary/25 px-5 py-4 transition-all hover:border-primary/50 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
              <Route className="size-5" aria-hidden />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-label font-semibold text-fg">
                  {lang === 'bn' ? 'ইন্টারেক্টিভ ট্যুর প্ল্যানার' : 'Interactive Tour Planner'}
                </h3>
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {lang === 'bn' ? 'নতুন' : 'Route Studio'}
                </span>
              </div>
              <p className="text-body-sm text-muted">
                {lang === 'bn'
                  ? 'তালিকাভুক্ত স্পট ও রেস্তোরাঁ থেকে চেকপয়েন্ট বেছে রুট তৈরি করুন এবং ভাড়া করা গাড়িতে শেয়ার করুন।'
                  : 'Select checkpoints from Coastline’s listed spots & dining venues, build your route, and share it with your hired ride.'}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-label font-semibold text-primary">
            {lang === 'bn' ? 'প্ল্যানার খুলুন' : 'Open Planner'}
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
        </Link>
      </div>
    </section>
  );
}

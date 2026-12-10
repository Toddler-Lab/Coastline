'use client';

import React from 'react';
import Link from 'next/link';
import { Compass } from '@/components/ui/icons';
import { Badge } from '@/components/ui/badge';
import { SERVICES, type ServiceKey } from '@/lib/services';
import { useLanguage } from '@/components/patterns/language';

export interface DestinationServiceShellProps {
  destination: {
    slug: string;
    name: string;
    nameBn?: string | null;
    accent?: string | null;
  };
  service: ServiceKey;
  title?: string;
  subtitle?: string;
  countLabel?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

export function DestinationServiceShell({
  destination,
  service,
  title,
  subtitle,
  countLabel,
  headerRight,
  children,
}: DestinationServiceShellProps) {
  const { lang } = useLanguage();
  const bn = lang === 'bn';
  const meta = SERVICES[service];
  const ServiceIcon = meta.icon;
  const destLabel = bn && destination.nameBn ? destination.nameBn : destination.name;
  const serviceLabel = bn ? meta.labelBn : meta.label;
  const heading =
    title ?? (bn ? `${destLabel}-এ ${serviceLabel}` : `${serviceLabel} in ${destLabel}`);
  const desc = subtitle ?? (bn ? meta.blurbBn : meta.blurb);

  return (
    <div className="page space-y-6 pb-20 text-fg" data-accent={destination.accent ?? undefined}>
      {/* 1. Unified Breadcrumb & Live Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-body-sm text-muted">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 transition-colors hover:text-primary"
          >
            <Compass aria-hidden className="size-4 text-primary" />
            <span>{bn ? 'এক্সপ্লোর' : 'Explore'}</span>
          </Link>
          <span aria-hidden>/</span>
          <Link
            href={`/d/${destination.slug}`}
            className="inline-flex min-h-11 items-center transition-colors hover:text-primary"
          >
            {destLabel}
          </Link>
          <span aria-hidden>/</span>
          <span className="font-semibold text-fg">{serviceLabel}</span>
        </nav>
        <Badge tone="success">{bn ? 'লাইভ বুকিং' : 'Live booking'}</Badge>
      </div>

      {/* 2. Unified Compact Glass Header Card */}
      <header className="bg-surface shadow-2 ring-1 ring-line rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-caption font-semibold text-primary">
                <ServiceIcon aria-hidden className="size-3.5" />
                <span>{serviceLabel}</span>
              </span>
              {countLabel ? (
                <span className="rounded-full border border-line bg-surface-alt/70 px-2.5 py-0.5 text-caption font-medium text-muted">
                  {countLabel}
                </span>
              ) : null}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl md:text-4xl">
              {heading}
            </h1>
            <p className="text-body-sm leading-relaxed text-muted">{desc}</p>
          </div>
          {headerRight ? <div className="shrink-0">{headerRight}</div> : null}
        </div>
      </header>

      {/* 3. Specialized Service Body */}
      <div className="space-y-6">{children}</div>
    </div>
  );
}

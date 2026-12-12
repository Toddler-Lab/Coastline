'use client';

import React from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { PlaceBar } from '@/components/shell/place-bar';
import { ServiceNavBar } from '@/components/shell/service-nav-bar';
import { SERVICES, type ServiceKey } from '@/lib/services';
import { useLanguage } from '@/components/patterns/language';

export interface DestinationServiceShellProps {
  destination: {
    slug: string;
    name: string;
    nameBn?: string | null;
    accent?: string | null;
    spots?: { slug: string; name: string; nameBn?: string | null }[];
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
  const destLabel = bn && destination.nameBn ? destination.nameBn : destination.name;
  const serviceLabel = bn ? meta.labelBn : meta.label;
  const heading =
    title ?? (bn ? `${destLabel}-এ ${serviceLabel}` : `${serviceLabel} in ${destLabel}`);
  const desc = subtitle ?? (bn ? meta.blurbBn : meta.blurb);

  return (
    <div className="page pb-20 text-fg" data-accent={destination.accent ?? undefined}>
      <PageHeader
        breadcrumb={[
          { label: bn ? 'বাংলাদেশ' : 'Bangladesh', href: '/' },
          { label: destLabel, href: `/d/${destination.slug}` },
          { label: serviceLabel },
        ]}
        title={heading}
        subtitle={
          <>
            {desc}
            {countLabel ? <span className="ms-2 tabular text-ink">· {countLabel}</span> : null}
          </>
        }
        actions={headerRight}
      />
      <PlaceBar
        destination={{
          slug: destination.slug,
          name: destination.name,
          nameBn: destination.nameBn,
          spots: destination.spots ?? [],
        }}
        className="mb-4"
      />
      <ServiceNavBar
        destinationSlug={destination.slug}
        activeService={service}
        className="mb-6"
      />
      <div className="space-y-6">{children}</div>
    </div>
  );
}

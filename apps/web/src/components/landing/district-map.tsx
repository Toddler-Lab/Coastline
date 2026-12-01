'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import data from '@/lib/bangladesh-districts.json';
import { DRONE_DESTINATIONS } from '@/lib/scenic-places-data';

export function DistrictMap({
  destinations,
  lang,
}: {
  destinations: DestinationSummaryDto[];
  lang: 'en' | 'bn';
}) {
  const router = useRouter();
  const [active, setActive] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const district = data.districts.find((item) => item.slug === active);
  const available = new Map(destinations.map((item) => [item.slug, item]));
  const links = destinations.filter((item) => data.districts.some((d) => d.slug === item.slug));
  const preview = available.get(previewId ?? '');
  const visual = DRONE_DESTINATIONS.find((item) => item.id === preview?.slug);
  const highlight = (slug: string) => {
    setActive(slug);
    if (available.has(slug)) setPreviewId(slug);
  };
  const districts = [...data.districts].sort(
    (a, b) => Number(available.has(a.slug)) - Number(available.has(b.slug)),
  );

  return (
    <div className="mt-10 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="relative mx-auto w-full max-w-[520px]">
        <svg
          viewBox={data.viewBox}
          className="block h-auto w-full"
          role="group"
          aria-label={lang === 'bn' ? 'বাংলাদেশের জেলা ম্যাপ' : 'District map of Bangladesh'}
        >
          {districts.map((item) => {
            const destination = available.get(item.slug);
            const path = (
              <path
                d={item.d}
                className={`transition-colors motion-reduce:transition-none ${destination ? (active === item.slug ? 'fill-primary' : 'fill-action-bg hover:fill-primary') : 'fill-surface-alt hover:fill-surface'}`}
                stroke="var(--bg)"
                strokeWidth={destination ? 1.6 : 1.2}
                strokeLinejoin="round"
              />
            );
            return destination ? (
              <a
                key={item.id}
                href={`/d/${destination.slug}`}
                role="link"
                aria-label={lang === 'bn' ? `${item.bn} দেখুন` : `Explore ${item.name}`}
                tabIndex={0}
                className="outline-none focus-visible:[&>path]:fill-primary"
                onMouseEnter={() => highlight(item.slug)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => highlight(item.slug)}
                onBlur={() => setActive(null)}
                onClick={(event) => {
                  if (
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  router.push(`/d/${destination.slug}`);
                }}
                onKeyDown={(event) => {
                  if (event.key === ' ' || event.key === 'Enter') {
                    event.preventDefault();
                    router.push(`/d/${destination.slug}`);
                  }
                }}
              >
                <title>{lang === 'bn' ? item.bn : item.name}</title>
                {path}
              </a>
            ) : (
              <g
                key={item.id}
                onMouseEnter={() => setActive(item.slug)}
                onMouseLeave={() => setActive(null)}
              >
                <title>{lang === 'bn' ? item.bn : item.name}</title>
                {path}
              </g>
            );
          })}
          {data.divisions.map((division) => (
            <path
              key={division.id}
              d={division.d}
              fill="none"
              stroke={district?.div === division.id ? 'var(--primary)' : 'var(--muted)'}
              strokeWidth={district?.div === division.id ? 3 : 1.8}
              strokeLinejoin="round"
              className="pointer-events-none transition-colors"
            />
          ))}
        </svg>
        {district && (
          <div
            className="glass-card pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl px-3 py-2 text-sm text-fg"
            style={{
              left: `${Math.max(20, Math.min(80, (district.cx / 428) * 100))}%`,
              top: `${(district.cy / 604) * 100}%`,
            }}
          >
            <strong className="block">{district.bn}</strong>
            <small className="block text-muted">
              {district.name} · {data.divisions.find((v) => v.id === district.div)?.bn}
            </small>
            {available.has(district.slug) && (
              <small>{lang === 'bn' ? 'ক্লিক করে দেখুন →' : 'Click to explore →'}</small>
            )}
          </div>
        )}
      </div>
      <aside>
        {preview && (
          <div className="glass-card mb-5 overflow-hidden rounded-2xl">
            <Link
              href={`/d/${preview.slug}`}
              className="group block focus-visible:outline-2 focus-visible:outline-primary"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-surface-alt">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={preview.slug}
                  src={`/media/places/${visual?.card ?? visual?.hero ?? 'bd_cinematic_poster'}.webp`}
                  alt={lang === 'bn' ? (preview.nameBn ?? preview.name) : preview.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                />
              </div>
              <div className="p-5">
                <h4 className="text-2xl font-bold text-fg">
                  {lang === 'bn' ? (preview.nameBn ?? preview.name) : preview.name}
                </h4>
                <p className="mt-1 text-sm text-muted">
                  {lang === 'bn' ? preview.name : preview.nameBn}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-fg">
                  {lang === 'bn' ? (visual?.tagBn ?? preview.tagline) : preview.tagline}
                </p>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 text-sm">
                  <span className="text-muted">
                    {preview.spotCount} {lang === 'bn' ? 'স্পট' : 'spots to discover'}
                  </span>
                  <span className="font-semibold text-primary">
                    {lang === 'bn' ? 'ঘুরে দেখুন →' : 'Explore →'}
                  </span>
                </div>
              </div>
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}

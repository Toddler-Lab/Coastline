'use client';

import { useState } from 'react';
import type { NearbyItemDto } from '@coastline/api-contracts';
import { clientApi } from '@/lib/api';
import { emergencyFacilities } from '@/lib/emergency-facilities';
import { formatDistance } from '@/lib/format';
import { Button } from '@/components/ui/button';

export function EmergencyFacilities({
  initialItems,
  destination,
  offline,
  lang,
}: {
  initialItems: NearbyItemDto[];
  destination?: string;
  offline: boolean;
  lang: 'en' | 'bn';
}) {
  const [items, setItems] = useState(initialItems);
  const [failed, setFailed] = useState(offline);
  const [locating, setLocating] = useState(false);
  const t = (en: string, bn: string) => (lang === 'bn' ? bn : en);
  function locate() {
    if (!navigator.geolocation) {
      setFailed(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const rows = await clientApi<NearbyItemDto[]>(
            `/nearby?type=FACILITY&radius=5000&lat=${coords.latitude}&lng=${coords.longitude}`,
          );
          setItems(emergencyFacilities(rows));
          setFailed(false);
        } catch {
          setFailed(true);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setFailed(true);
        setLocating(false);
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {t(
          'Public facility listings within 5 km of the destination centre, or your location after you choose it. Availability is not guaranteed.',
          'গন্তব্য কেন্দ্রের বা আপনার বাছাই করা অবস্থানের ৫ কিমির মধ্যে প্রকাশ্য সহায়তা কেন্দ্রের তালিকা। সেবা পাওয়ার নিশ্চয়তা দেওয়া হয় না।',
        )}
      </p>
      <Button variant="secondary" onClick={locate} loading={locating}>
        {t('Use my location', 'আমার অবস্থান ব্যবহার করুন')}
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {t(
            'Could not refresh nearby facilities. You can still call the numbers above.',
            'কাছাকাছি সহায়তা কেন্দ্রের তথ্য হালনাগাদ করা যায়নি। উপরের নম্বরে কল করতে পারেন।',
          )}
        </p>
      )}
      {!items.length && !failed && (
        <p className="text-muted">
          {t(
            'No hospital, first-aid or lifeguard posts listed within this area.',
            'এই এলাকায় কোনো হাসপাতাল, প্রাথমিক চিকিৎসা বা লাইফগার্ড পোস্ট তালিকাভুক্ত নেই।',
          )}
        </p>
      )}
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="bg-surface shadow-1 ring-1 ring-line rounded-2xl p-4">
            <h3 className="font-semibold">
              {lang === 'bn' ? item.titleBn || item.title : item.title}
            </h3>
            <p className="mt-1 text-sm text-muted">{item.summary}</p>
            <div className="mt-3 flex flex-wrap justify-between gap-3 text-sm">
              <span>{formatDistance(item.distanceMeters, lang)}</span>
              <a
                className="font-semibold text-primary underline"
                href={`https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('Directions', 'দিকনির্দেশনা')}
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

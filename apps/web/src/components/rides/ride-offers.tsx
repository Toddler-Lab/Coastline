'use client';
import { useEffect, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import type { RideJobDto, RideVehicleOfferDto } from '@coastline/api-contracts';
import { acceptRideVehicleCounter, listMyRideVehicleOffers, listMyRideJobs } from '@/lib/rides-api';
import { saveJobDraft } from '@/lib/checkout';
import { formatMoney } from '@/lib/format';
import { useLanguage } from '@/components/patterns/language';
import { Button } from '@/components/ui/button';
export function RideOffers({ refreshKey = 0 }: { refreshKey?: number }) {
  const { lang, t } = useLanguage();
  const nav = useNavigate();
  const [offers, setOffers] = useState<RideVehicleOfferDto[]>([]),
    [jobs, setJobs] = useState<RideJobDto[]>([]),
    [reload, setReload] = useState(0),
    [busyRef, setBusyRef] = useState<string | null>(null),
    [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([listMyRideVehicleOffers(), listMyRideJobs()])
      .then(([o, j]) => {
        if (active) {
          setOffers(o);
          setJobs(j);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [refreshKey, reload]);
  const checkout = (job: RideJobDto) =>
    nav.push(
      `/checkout/${saveJobDraft('ride', job.publicRef, job.vehicleLabel, job.depositMinor, `${job.rideDate} · ${job.timeWindow}`)}`,
    );
  if (!offers.length && !error) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-title-sm">
          {t('Your vehicle fare offers', 'আপনার গাড়ির ভাড়ার প্রস্তাব')}
        </h2>
        <Button variant="secondary" size="sm" onClick={() => setReload((n) => n + 1)}>
          {t('Refresh', 'হালনাগাদ করুন')}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {t(
            'Could not load fare offers. Retry when connected.',
            'ভাড়ার প্রস্তাব লোড করা যায়নি। সংযোগ থাকলে আবার চেষ্টা করুন।',
          )}
        </p>
      )}
      {offers.map((o) => {
        const job = jobs.find((j) => j.publicRef === o.jobRef);
        return (
          <article
            key={o.id}
            className="bg-surface shadow-1 ring-1 ring-line space-y-3 rounded-2xl p-4"
          >
            <p className="font-semibold">
              {o.packageTitle} · {o.providerName}
            </p>
            <p className="text-sm text-muted">
              {o.publicRef} ·{' '}
              {t(
                o.status,
                (
                  {
                    PENDING: 'অপেক্ষমাণ',
                    COUNTERED: 'পাল্টা প্রস্তাব',
                    ACCEPTED: 'গৃহীত',
                    DECLINED: 'প্রত্যাখ্যাত',
                  } as const
                )[o.status],
              )}{' '}
              · {formatMoney(o.counterFareMinor ?? o.offeredFareMinor, o.currency, lang)}
            </p>
            {o.status === 'COUNTERED' && (
              <Button
                pending={busyRef === o.publicRef || (busyRef === null && nav.pending)}
                onClick={async () => {
                  if (busyRef) return;
                  setBusyRef(o.publicRef);
                  try {
                    checkout(await acceptRideVehicleCounter(o.publicRef));
                  } catch {
                    setError(true);
                  } finally {
                    setBusyRef(null);
                  }
                }}
              >
                {t(
                  'Accept counter and continue to checkout',
                  'পাল্টা প্রস্তাব গ্রহণ করে চেকআউটে যান',
                )}
              </Button>
            )}
            {job?.status === 'PENDING_DEPOSIT' && (
              <Button pending={nav.pending} onClick={() => checkout(job)}>
                {t('Continue to checkout', 'চেকআউটে যান')} ·{' '}
                {formatMoney(job.depositMinor, job.currency, lang)}
              </Button>
            )}
          </article>
        );
      })}
    </section>
  );
}

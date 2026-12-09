'use client';

import { useId, useRef, useState } from 'react';
import type { BeachPointSummary } from '@coastline/api-contracts';
import type { MapBedData } from '@/components/map/coast-map';
import { Button } from '@/components/ui/button';
import { formatIsoTime, formatMoney, formatDateKey } from '@/lib/format';
import { cn } from '@/lib/cn';
import styles from './beach-scene.module.css';

export type SceneBed = MapBedData & {
  selectable: boolean;
  hourlyPriceMinor: number;
  currency: string;
};
interface BeachSceneProps {
  point: BeachPointSummary;
  beds: SceneBed[];
  bn: boolean;
  loading: boolean;
  date: string;
  startIso: string | null;
  hours: number;
  stateLabel: Record<MapBedData['state'], string>;
  onToggleBed: (id: string) => void;
}
const CHAIRS_PER_VIEW = 6;
const CHAIR_X = [12, 28, 43, 58, 73, 88];

/** Generated scenery is illustrative; IDs, rates and availability come from live inventory. */
export function BeachScene({
  point,
  beds,
  bn,
  loading,
  date,
  startIso,
  hours,
  stateLabel,
  onToggleBed,
}: BeachSceneProps) {
  const [page, setPage] = useState(0);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const lang = bn ? 'bn' : 'en';
  const pageCount = Math.max(1, Math.ceil(beds.length / CHAIRS_PER_VIEW));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleBeds = beds.slice(
    currentPage * CHAIRS_PER_VIEW,
    (currentPage + 1) * CHAIRS_PER_VIEW,
  );
  const inspected = beds.find((bed) => bed.id === inspectedId);
  function closeDetails() {
    setInspectedId(null);
    triggerRef.current?.focus();
  }
  return (
    <div
      className={styles.scene}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && inspected) {
          event.stopPropagation();
          closeDetails();
        }
      }}
    >
      <div
        className={styles.panorama}
        tabIndex={0}
        role="group"
        aria-label={bn ? 'বিচ দৃশ্য, পাশে স্ক্রল করুন' : 'Beach scene, scroll sideways to explore'}
        aria-busy={loading}
      >
        <div className={styles.stage}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/media/sunbeds/${point.code.toLowerCase()}.webp`}
            alt=""
            className={styles.photo}
            draggable={false}
          />
          <div className={styles.scrim} aria-hidden />
          {visibleBeds.map((bed, index) => (
            <button
              key={bed.id}
              type="button"
              style={{ left: `${CHAIR_X[index]}%` }}
              className={cn(
                styles.chair,
                styles[bed.state],
                inspectedId === bed.id && styles.inspected,
              )}
              aria-label={`${bed.code} · ${stateLabel[bed.state]}`}
              aria-pressed={bed.state === 'selected'}
              aria-expanded={inspectedId === bed.id}
              aria-controls={inspectedId === bed.id ? panelId : undefined}
              onClick={(event) => {
                triggerRef.current = event.currentTarget;
                setInspectedId(bed.id);
                requestAnimationFrame(() => closeRef.current?.focus());
              }}
            >
              <span className={styles.chairLabel}>
                <span className={styles.dot} />
                {bed.code}
                <span className="sr-only"> · {stateLabel[bed.state]}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      {!inspected ? (
        <div className={styles.heading}>
          <p>{bn ? 'সমুদ্রের পাশে আপনার জায়গা' : 'A little closer to the ocean'}</p>
          <h2>{point.name}</h2>
          <span>
            {bn
              ? 'চেয়ারে ট্যাপ করে বিস্তারিত দেখুন · পাশে স্ক্রল করুন'
              : 'Tap a lounger to explore · swipe to look around'}
          </span>
        </div>
      ) : null}
      {inspected ? (
        <div
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`${panelId}-title`}
          className={styles.details}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted">{point.name}</p>
              <h3 id={`${panelId}-title`} className="mt-1 text-xl font-bold">
                {inspected.code}
              </h3>
            </div>
            <Button
              ref={closeRef}
              size="sm"
              variant="ghost"
              onClick={closeDetails}
              aria-label={bn ? 'বিস্তারিত বন্ধ করুন' : 'Close chair details'}
            >
              ×
            </Button>
          </div>
          <p className={cn(styles.availability, styles[inspected.state])}>
            <span className={styles.dot} />
            {stateLabel[inspected.state]}
          </p>
          <dl className={styles.facts}>
            <div>
              <dt>{bn ? 'তারিখ' : 'Date'}</dt>
              <dd>{formatDateKey(date, lang)}</dd>
            </div>
            <div>
              <dt>{bn ? 'সময়' : 'Time'}</dt>
              <dd>
                {startIso
                  ? `${formatIsoTime(startIso, lang)} · ${hours} ${bn ? 'ঘণ্টা' : hours === 1 ? 'hour' : 'hours'}`
                  : bn
                    ? 'উপরে সময় বাছুন'
                    : 'Choose a time above'}
              </dd>
            </div>
            <div>
              <dt>{bn ? 'ঘণ্টাপ্রতি' : 'Hourly rate'}</dt>
              <dd>{formatMoney(inspected.hourlyPriceMinor, inspected.currency, lang)}</dd>
            </div>
            <div>
              <dt>{bn ? 'মোট' : 'Total'}</dt>
              <dd>{formatMoney(inspected.hourlyPriceMinor * hours, inspected.currency, lang)}</dd>
            </div>
          </dl>
          <Button
            block
            disabled={!inspected.selectable && inspected.state !== 'selected'}
            onClick={() => onToggleBed(inspected.id)}
          >
            {inspected.state === 'selected'
              ? bn
                ? 'নির্বাচন সরান'
                : 'Remove lounger'
              : inspected.selectable
                ? bn
                  ? 'এই চেয়ার বাছুন'
                  : 'Select this lounger'
                : bn
                  ? 'এই সময়ে পাওয়া যাচ্ছে না'
                  : 'Unavailable for this time'}
          </Button>
        </div>
      ) : null}
      <div className={styles.footer}>
        <p>
          {bn ? 'AI-তে তৈরি দৃশ্য · প্রকৃত অবস্থান নয়' : 'AI-created setting · illustrative layout'}
        </p>
        {beds.length ? (
          <div className={styles.pager}>
            <Button
              size="sm"
              variant="secondary"
              disabled={currentPage === 0}
              aria-label={bn ? 'আগের চেয়ারগুলো' : 'Previous loungers'}
              onClick={() => {
                setPage(currentPage - 1);
                setInspectedId(null);
              }}
            >
              ←
            </Button>
            <span aria-live="polite">
              {currentPage * CHAIRS_PER_VIEW + 1}–
              {Math.min((currentPage + 1) * CHAIRS_PER_VIEW, beds.length)} / {beds.length}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={currentPage + 1 >= pageCount}
              aria-label={bn ? 'পরের চেয়ারগুলো' : 'Next loungers'}
              onClick={() => {
                setPage(currentPage + 1);
                setInspectedId(null);
              }}
            >
              →
            </Button>
          </div>
        ) : (
          <span role="status">
            {loading
              ? bn
                ? 'সানবেড লোড হচ্ছে…'
                : 'Loading loungers…'
              : bn
                ? 'প্রাপ্যতার জন্য নিচের তালিকা দেখুন'
                : 'See the list below for availability'}
          </span>
        )}
      </div>
    </div>
  );
}

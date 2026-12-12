'use client';

import { useEffect, useRef, useState } from 'react';
import { useSceneGate } from '@/components/scenes/use-scene-gate';
import { useReducedMotion } from '@/lib/use-motion';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Umbrella } from '@/components/ui/icons';
import type { Sunbed3DItem, Sunbed3DState } from './sunbed-3d-layout';
import {
  mountSunbed3DScene,
  type SunbedCameraPreset,
  type SunbedHoverInfo,
  type SunbedSceneController,
} from './sunbed-3d-scene';

export interface Sunbed3DCanvasProps {
  pointName: string;
  beds: Sunbed3DItem[];
  hour: number;
  lang: 'en' | 'bn';
  onToggleBed: (id: string) => void;
}

const PRESETS: ReadonlyArray<{ id: SunbedCameraPreset; en: string; bn: string }> = [
  { id: 'overview', en: 'Overview', bn: 'ওভারভিউ' },
  { id: 'waterline', en: 'Waterline', bn: 'সৈকত তীর' },
  { id: 'top', en: 'Top-Down', bn: 'উপর থেকে' },
];

const STATE_LABELS: Record<Sunbed3DState, { en: string; bn: string; toneClass: string }> = {
  free: { en: 'Free', bn: 'খালি', toneClass: 'text-emerald-700' },
  selected: { en: 'Selected', bn: 'নির্বাচিত', toneClass: 'text-primary' },
  mine: { en: 'Yours', bn: 'আপনার', toneClass: 'text-sky-700' },
  booked: { en: 'Booked', bn: 'বুকড', toneClass: 'text-rose-700' },
  off: { en: 'Unavailable', bn: 'বন্ধ', toneClass: 'text-muted' },
};

export default function Sunbed3DViewport({
  pointName,
  beds,
  hour,
  lang,
  onToggleBed,
}: Sunbed3DCanvasProps) {
  const bn = lang === 'bn';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<SunbedSceneController | null>(null);

  const onToggleBedRef = useRef(onToggleBed);
  onToggleBedRef.current = onToggleBed;
  const initialBedsRef = useRef(beds);
  initialBedsRef.current = beds;
  const initialHourRef = useRef(hour);
  initialHourRef.current = hour;

  const sceneState = useSceneGate(containerRef);
  const reducedMotion = useReducedMotion();

  const [ready, setReady] = useState(false);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [preset, setPreset] = useState<SunbedCameraPreset>('overview');
  const [overlayOn, setOverlayOn] = useState(true);
  const [hoverInfo, setHoverInfo] = useState<SunbedHoverInfo | null>(null);

  useEffect(() => {
    if (sceneState !== 'ready' || !canvasRef.current) return;
    setReady(false);
    setSceneError(null);

    const controller = mountSunbed3DScene({
      canvas: canvasRef.current,
      items: initialBedsRef.current,
      hour: initialHourRef.current,
      reducedMotion,
      onHover: setHoverInfo,
      onToggleBed: (id) => onToggleBedRef.current(id),
      onReady: () => setReady(true),
      onError: (msg) => setSceneError(msg),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
      setHoverInfo(null);
    };
  }, [sceneState, reducedMotion]);

  useEffect(() => {
    controllerRef.current?.updateBeds(beds);
  }, [beds]);

  useEffect(() => {
    controllerRef.current?.setHour(hour);
  }, [hour]);

  function handlePreset(next: SunbedCameraPreset) {
    setPreset(next);
    controllerRef.current?.setPreset(next);
  }

  function handleToggleOverlay() {
    const next = !overlayOn;
    setOverlayOn(next);
    controllerRef.current?.setOverlayVisible(next);
  }

  if (sceneState === 'off' || sceneError) {
    return (
      <div
        ref={containerRef}
        className="grid h-full w-full place-items-center bg-surface-alt px-6 text-center"
      >
        <div className="max-w-sm space-y-2.5 rounded-2xl border border-line bg-surface p-5 shadow-1">
          <div className="mx-auto grid size-10 place-items-center rounded-full bg-primary-soft text-primary">
            <Umbrella className="size-5" aria-hidden />
          </div>
          <p className="text-sm font-bold text-fg">
            {bn ? 'থ্রিডি সৈকত দৃশ্য এখন পাওয়া যাচ্ছে না' : '3D beach view is unavailable'}
          </p>
          <p className="text-xs leading-relaxed text-muted">
            {sceneError ??
              (bn
                ? 'পাশের সানবেড গ্রিড তালিকা থেকে সরাসরি খালি সানবেড বেছে নিন।'
                : 'Select open sunbeds directly from the Sunbed Grid List.')}
          </p>
        </div>
      </div>
    );
  }

  const hoverState = hoverInfo ? STATE_LABELS[hoverInfo.bed.state] : null;

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-surface-alt">
      <canvas
        ref={canvasRef}
        aria-label={
          bn
            ? `${pointName} এর থ্রিডি সৈকত দৃশ্য। ঘুরাতে ড্র্যাগ করুন এবং বুক করতে সানবেডে ক্লিক করুন।`
            : `Interactive 3D beach view for ${pointName}. Drag to orbit, scroll to zoom, and click a free sunbed to select it.`
        }
        className="block h-full w-full touch-none outline-none"
      />

      {/* Top-left beach pill */}
      <div className="pointer-events-none absolute left-3.5 top-3.5 flex items-center gap-2 rounded-full border border-line bg-glass-strong px-3 py-1.5 text-xs font-semibold text-fg shadow-1 backdrop-blur-md">
        <span className="inline-block size-2 rounded-full bg-emerald-500" aria-hidden />
        <span className="max-w-[180px] truncate">{pointName}</span>
        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary">
          3D
        </span>
      </div>

      {/* Top-right availability ring toggle */}
      <div className="absolute right-3.5 top-3.5">
        <button
          type="button"
          aria-pressed={overlayOn}
          onClick={handleToggleOverlay}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-1 backdrop-blur-md transition-colors',
            overlayOn
              ? 'border-primary/40 bg-glass-strong text-primary'
              : 'border-line bg-glass-strong text-muted hover:text-fg',
          )}
        >
          <Umbrella className="size-3.5" aria-hidden />
          {bn ? 'উপলব্ধতা রিং' : 'Availability'}
        </button>
      </div>

      {/* Bottom-left camera presets */}
      <div
        role="group"
        aria-label={bn ? 'ক্যামেরা ভিউ' : 'Camera views'}
        className="absolute bottom-3.5 left-3.5 flex flex-wrap items-center gap-1.5 rounded-full border border-line bg-glass-strong p-1 shadow-1 backdrop-blur-md"
      >
        {PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => handlePreset(item.id)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                active
                  ? 'bg-primary text-action-fg shadow-sm'
                  : 'text-muted hover:bg-surface-alt hover:text-fg',
              )}
            >
              {bn ? item.bn : item.en}
            </button>
          );
        })}
      </div>

      {/* Hover tooltip */}
      {hoverInfo && hoverState ? (
        <div
          role="status"
          className="pointer-events-none absolute z-10 rounded-xl border border-line bg-glass-strong px-3 py-2 text-xs shadow-2 backdrop-blur-md"
          style={{
            left: Math.max(12, hoverInfo.screenX + 14),
            top: Math.max(12, hoverInfo.screenY + 14),
          }}
        >
          <div className="flex items-center gap-2 font-bold text-fg">
            <span className="tabular">{hoverInfo.bed.code}</span>
            <span className="text-muted">·</span>
            <span className="text-muted">
              {bn ? `সারি ${hoverInfo.rowLabel}` : `Row ${hoverInfo.rowLabel}`}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span className={cn('font-semibold', hoverState.toneClass)}>
              {bn ? hoverState.bn : hoverState.en}
            </span>
            <span className="text-muted">·</span>
            <span className="tabular font-semibold text-fg">
              {formatMoney(hoverInfo.bed.hourlyPriceMinor, hoverInfo.bed.currency, lang)}/
              {bn ? 'ঘণ্টা' : 'hr'}
            </span>
          </div>
        </div>
      ) : null}

      {/* Loading overlay while GLB & textures initialize */}
      {!ready ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-surface-alt/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-line bg-surface px-5 py-4 shadow-1">
            <span
              aria-hidden
              className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent"
            />
            <p className="text-xs font-semibold text-muted">
              {bn ? 'থ্রিডি সৈকত লোড হচ্ছে…' : 'Loading 3D beach view…'}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

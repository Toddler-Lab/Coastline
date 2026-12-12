'use client';

import { useEffect, useRef, useState } from 'react';
import { useSceneGate } from '@/components/scenes/use-scene-gate';
import { useReducedMotion } from '@/lib/use-motion';
import { cn } from '@/lib/cn';
import { UtensilsCrossed } from '@/components/ui/icons';
import type { DiningTable3DItem, DiningTable3DState } from './dining-3d-layout';
import {
  mountDining3DScene,
  type DiningCameraPreset,
  type DiningHoverInfo,
  type DiningSceneController,
} from './dining-3d-scene';

export interface Dining3DCanvasProps {
  venueName: string;
  tables: DiningTable3DItem[];
  hour: number;
  party: number;
  lang: 'en' | 'bn';
  onSelectTable: (id: string) => void;
}

const PRESETS: ReadonlyArray<{ id: DiningCameraPreset; en: string; bn: string }> = [
  { id: 'overview', en: 'Overview', bn: 'ওভারভিউ' },
  { id: 'floor', en: 'Floor', bn: 'ফ্লোর ভিউ' },
  { id: 'top', en: 'Top-Down', bn: 'উপর থেকে' },
];

function stateLabelFor(
  state: DiningTable3DState,
  party: number,
  bn: boolean,
): { text: string; toneClass: string } {
  if (state === 'free') return { text: bn ? 'খালি' : 'Available', toneClass: 'text-emerald-700' };
  if (state === 'selected') return { text: bn ? 'নির্বাচিত' : 'Selected', toneClass: 'text-primary' };
  if (state === 'booked') return { text: bn ? 'বুকড' : 'Booked', toneClass: 'text-rose-700' };
  return {
    text: bn ? `${party} জনের জন্য ছোট` : `Too small for ${party} guests`,
    toneClass: 'text-muted',
  };
}

export default function Dining3DViewport({
  venueName,
  tables,
  hour,
  party,
  lang,
  onSelectTable,
}: Dining3DCanvasProps) {
  const bn = lang === 'bn';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<DiningSceneController | null>(null);

  const onSelectTableRef = useRef(onSelectTable);
  onSelectTableRef.current = onSelectTable;
  const initialTablesRef = useRef(tables);
  initialTablesRef.current = tables;
  const initialHourRef = useRef(hour);
  initialHourRef.current = hour;

  const sceneState = useSceneGate(containerRef);
  const reducedMotion = useReducedMotion();

  const [ready, setReady] = useState(false);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DiningCameraPreset>('overview');
  const [overlayOn, setOverlayOn] = useState(true);
  const [hoverInfo, setHoverInfo] = useState<DiningHoverInfo | null>(null);

  useEffect(() => {
    if (sceneState !== 'ready' || !canvasRef.current) return;
    setReady(false);
    setSceneError(null);

    const controller = mountDining3DScene({
      canvas: canvasRef.current,
      items: initialTablesRef.current,
      hour: initialHourRef.current,
      reducedMotion,
      onHover: setHoverInfo,
      onSelectTable: (id) => onSelectTableRef.current(id),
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
    controllerRef.current?.updateTables(tables);
  }, [tables]);

  useEffect(() => {
    controllerRef.current?.setHour(hour);
  }, [hour]);

  function handlePreset(next: DiningCameraPreset) {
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
            <UtensilsCrossed className="size-5" aria-hidden />
          </div>
          <p className="text-sm font-bold text-fg">
            {bn ? 'থ্রিডি ডাইনিং ভিউ এখন পাওয়া যাচ্ছে না' : '3D dining view is unavailable'}
          </p>
          <p className="text-xs leading-relaxed text-muted">
            {sceneError ??
              (bn
                ? 'পাশের টেবিল তালিকা থেকে সরাসরি খালি টেবিল বেছে নিন।'
                : 'Select an available table directly from the Table List.')}
          </p>
        </div>
      </div>
    );
  }

  const hoverState = hoverInfo ? stateLabelFor(hoverInfo.table.state, party, bn) : null;

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-surface-alt">
      <canvas
        ref={canvasRef}
        aria-label={
          bn
            ? `${venueName} এর থ্রিডি ডাইনিং রুম। ঘুরাতে ড্র্যাগ করুন এবং টেবিল নির্বাচন করতে ক্লিক করুন।`
            : `Interactive 3D dining floor for ${venueName}. Drag to orbit, scroll to zoom, and click an available table to select it.`
        }
        className="block h-full w-full touch-none outline-none"
      />

      {/* Top-left venue pill */}
      <div className="pointer-events-none absolute left-3.5 top-3.5 flex items-center gap-2 rounded-full border border-line bg-glass-strong px-3 py-1.5 text-xs font-semibold text-fg shadow-1 backdrop-blur-md">
        <span className="inline-block size-2 rounded-full bg-emerald-500" aria-hidden />
        <span className="max-w-[180px] truncate">{venueName}</span>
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
          <UtensilsCrossed className="size-3.5" aria-hidden />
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
            <span className="tabular">{hoverInfo.table.code}</span>
            <span className="text-muted">·</span>
            <span className="text-muted">
              {hoverInfo.table.seats} {bn ? 'আসন' : 'seats'}
            </span>
          </div>
          <div className="mt-0.5">
            <span className={cn('font-semibold', hoverState.toneClass)}>{hoverState.text}</span>
          </div>
        </div>
      ) : null}

      {/* Loading overlay */}
      {!ready ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-surface-alt/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-line bg-surface px-5 py-4 shadow-1">
            <span
              aria-hidden
              className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent"
            />
            <p className="text-xs font-semibold text-muted">
              {bn ? 'থ্রিডি ডাইনিং রুম লোড হচ্ছে…' : 'Loading 3D dining room…'}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

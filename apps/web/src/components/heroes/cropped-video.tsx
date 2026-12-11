'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pause, Play } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { useLite, useReducedMotion } from '@/lib/use-motion';

/**
 * Share of the clip's height kept out of frame at the bottom. The drone clips carry the source
 * channel's burned-in watermark from about 92% down; 14% clears it with margin.
 */
export const WATERMARK_CROP = 0.14;

/**
 * Taller than the frame and anchored to the top: whichever way `object-cover` crops, at least the
 * bottom WATERMARK_CROP of the clip falls outside the frame's `overflow-hidden` edge.
 */
const MEDIA = 'absolute inset-x-0 top-0 w-full object-cover object-top';
const MEDIA_STYLE = { height: `${100 / (1 - WATERMARK_CROP)}%` };

const subscribeNothing = () => () => {};

/**
 * Muted, looping drone clip with its watermark cropped off (design.md §3.1, §7.1). The poster is
 * cropped the same way. The clip mounts only on the client, after hydration: server HTML carries
 * the poster alone, so visitors under reduced motion or in `lite` (who keep the poster) never
 * fetch the clip, unless they started it themselves (`requested`). The Pause/Play button keeps
 * moving content stoppable (WCAG 2.2.2) and follows the element's own play/pause events.
 */
export function CroppedVideo({
  src,
  poster,
  lang,
  className,
  controlClassName = 'right-3 top-3',
  posterPriority = false,
  posterSrcSet,
  posterSizes,
  shade,
  requested = false,
}: {
  src: string;
  poster: string;
  lang: 'en' | 'bn';
  className?: string;
  /** Position of the Pause/Play button inside the frame. */
  controlClassName?: string;
  /** The poster is the page's LCP image. */
  posterPriority?: boolean;
  /** Smaller renditions of the poster (`srcset`), with their `sizes`. */
  posterSrcSet?: string;
  posterSizes?: string;
  /** Background classes for a scrim over the clip, drawn under the Pause/Play button. */
  shade?: string;
  /** The visitor started this clip (a Watch button): it plays even under reduced motion or lite. */
  requested?: boolean;
}) {
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const reducedMotion = useReducedMotion();
  const lite = useLite();
  const showVideo = mounted && (requested || (!reducedMotion && !lite));
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!showVideo) return;
    const el = videoRef.current;
    if (!el) return;
    // The first frame may already be decoded before React attached its media listeners.
    if (el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) setReady(true);
    setPlaying(true);
    // Autoplay can be refused (power saving, browser policy): offer Play instead.
    el.play()?.catch(() => setPlaying(false));
    return () => {
      // Unmounting alone does not stop a download: detach the source too.
      el.pause();
      el.removeAttribute('src');
      el.load();
      setReady(false);
    };
  }, [showVideo, src]);

  const toggle = () => {
    const el = videoRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      setPlaying(true);
      el.play()?.catch(() => setPlaying(false));
    }
  };

  const label = playing
    ? lang === 'bn'
      ? 'ভিডিও থামান'
      : 'Pause video'
    : lang === 'bn'
      ? 'ভিডিও চালান'
      : 'Play video';

  return (
    <div data-cropped-video className={cn('relative overflow-hidden', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- local poster, cropped by CSS */}
      <img
        src={poster}
        srcSet={posterSrcSet}
        sizes={posterSrcSet ? posterSizes : undefined}
        alt=""
        loading={posterPriority ? 'eager' : undefined}
        fetchPriority={posterPriority ? 'high' : undefined}
        className={MEDIA}
        style={MEDIA_STYLE}
      />
      {showVideo ? (
        <video
          ref={videoRef}
          key={src}
          src={src}
          muted
          autoPlay
          loop
          playsInline
          preload="auto"
          aria-hidden
          onCanPlay={() => setReady(true)}
          onLoadedData={() => setReady(true)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className={cn(
            MEDIA,
            'transition-opacity duration-700',
            ready ? 'opacity-100' : 'opacity-0',
          )}
          style={MEDIA_STYLE}
        />
      ) : null}
      {shade ? <div aria-hidden className={cn('absolute inset-0', shade)} /> : null}
      {showVideo ? (
        <button
          type="button"
          onClick={toggle}
          aria-label={label}
          className={cn(
            'glass absolute z-10 grid size-11 place-items-center rounded-full text-ink',
            controlClassName,
          )}
        >
          {playing ? (
            <Pause aria-hidden className="size-5" />
          ) : (
            <Play aria-hidden className="size-5" />
          )}
        </button>
      ) : null}
    </div>
  );
}

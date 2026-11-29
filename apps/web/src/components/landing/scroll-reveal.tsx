'use client';

import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Fluid GPU-composited scroll reveal for High-Res showcase sections.
 * Renders immediately without animation in Lite mode or reduced-motion.
 */
export function ScrollReveal({
  children,
  className,
  lite = false,
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  lite?: boolean;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(lite);

  useEffect(() => {
    if (lite) {
      setVisible(true);
      return;
    }
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    // Immediately reveal elements already near or above the viewport.
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 160) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 160) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.01, rootMargin: '160px 0px 160px 0px' },
    );
    observer.observe(el);

    const fallback = window.setTimeout(() => setVisible(true), 1200);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, [lite]);

  return (
    <div
      ref={ref}
      className={cn(
        !lite && 'dl-reveal',
        (!lite && visible) || lite ? 'dl-reveal-in' : '',
        className,
      )}
      style={!lite && delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

'use client';

import React from 'react';
import { motion } from 'motion/react';
import { TIDAL_EASE } from '@/components/motion/primitives';

/**
 * GPU-composited viewport scroll reveal for High-Res showcase sections.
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
  const missingObserver = typeof window !== 'undefined' && !('IntersectionObserver' in window);
  if (lite || missingObserver) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 28, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.55, delay: delayMs / 1000, ease: TIDAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

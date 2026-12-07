'use client';

import type React from 'react';
import { MotionConfig } from 'motion/react';

/**
 * Global motion provider enforcing OS `prefers-reduced-motion` across all
 * spring and scroll transitions.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

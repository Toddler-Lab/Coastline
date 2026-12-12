'use client';

import React, { useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { motion, useScroll, useSpring } from 'motion/react';
import { cn } from '@/lib/cn';
import { NavLink } from '@/components/ui/progress-line';

export const TIDAL_EASE = [0.22, 1, 0.36, 1] as const;

export const TIDAL_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 28,
  mass: 0.9,
};

function updateSpotlight(event: React.PointerEvent<HTMLElement>) {
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
  el.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
}

/** Smooth GPU-composited entrance on visitor route changes. */
export function PageEntrance({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: TIDAL_EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Specular pointer-tracking glass card with damped spring lift & press feedback. */
export function SpotlightCard({
  children,
  className,
  lift = true,
}: {
  children: React.ReactNode;
  className?: string;
  lift?: boolean;
}) {
  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    updateSpotlight(e);
  }, []);

  return (
    <motion.div
      onPointerMove={onPointerMove}
      whileHover={lift ? { y: -4 } : undefined}
      whileTap={lift ? { scale: 0.988 } : undefined}
      transition={TIDAL_SPRING}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}

/** Client-interactive Link card usable from Server Components (Hotel/Venue/Spot cards). */
export function SpotlightLinkCard({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const onPointerMove = useCallback((e: React.PointerEvent<HTMLAnchorElement>) => {
    updateSpotlight(e);
  }, []);

  return (
    <motion.div
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.988 }}
      transition={TIDAL_SPRING}
      className="h-full"
    >
      <NavLink
        href={href}
        veil
        onPointerMove={onPointerMove}
        className={cn(
          'group relative flex h-full flex-col overflow-hidden rounded-2xl bg-surface shadow-1 ring-1 ring-line transition-shadow duration-[var(--t)] hover:shadow-2 sm:rounded-lg',
          className,
        )}
      >
        {children}
      </NavLink>
    </motion.div>
  );
}

const gridVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.46, ease: TIDAL_EASE },
  },
};

/** Viewport-triggered staggered container for card grids. */
export function StaggerGrid({
  children,
  className,
  lite = false,
}: {
  children: React.ReactNode;
  className?: string;
  lite?: boolean;
}) {
  const missingObserver = typeof window !== 'undefined' && !('IntersectionObserver' in window);
  if (lite || missingObserver) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      variants={gridVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.06 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  lite = false,
}: {
  children: React.ReactNode;
  className?: string;
  lite?: boolean;
}) {
  const missingObserver = typeof window !== 'undefined' && !('IntersectionObserver' in window);
  if (lite || missingObserver) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div variants={itemVariants} className={className}>
      {children}
    </motion.div>
  );
}

/** 2px oceanic scroll progress hairline anchored to the navbar edge. */
export function ScrollProgressBar({ className }: { className?: string }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden
      style={{ scaleX }}
      className={cn(
        'pointer-events-none absolute inset-x-4 bottom-0 h-[2px] origin-left rounded-full bg-gradient-to-r from-primary via-sun to-primary opacity-80',
        className,
      )}
    />
  );
}

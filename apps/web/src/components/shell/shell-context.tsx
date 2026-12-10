'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/cn';

/*
 * The visitor shell's action-bar slot (design.md §5.1): flow pages (booking steps, checkout, the
 * sunbed picker) render `ShellActionBar`, and the bottom bar hides only while that slot is filled.
 * No page adds or removes bottom-bar items.
 */

interface ShellValue {
  actionBars: number;
  register: () => () => void;
}

const ShellContext = createContext<ShellValue | null>(null);

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [actionBars, setActionBars] = useState(0);
  // Stable, so a mounted action bar registers exactly once.
  const register = useCallback(() => {
    setActionBars((count) => count + 1);
    return () => setActionBars((count) => Math.max(0, count - 1));
  }, []);
  const value = useMemo<ShellValue>(() => ({ actionBars, register }), [actionBars, register]);
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

/** True while a flow page shows its own action bar in place of the bottom bar. */
export function useActionBarActive(): boolean {
  return (useContext(ShellContext)?.actionBars ?? 0) > 0;
}

/** A flow page's sticky action bar. Fills the shell slot while mounted. */
export function ShellActionBar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const register = useContext(ShellContext)?.register;
  useEffect(() => register?.(), [register]);
  return (
    <div
      data-shell-action-bar
      className={cn(
        'no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-2',
        className,
      )}
    >
      {children}
    </div>
  );
}

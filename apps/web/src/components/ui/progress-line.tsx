'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LoaderCircle } from '@/components/ui/icons';
import { useLanguage } from '@/components/patterns/language';
import { cn } from '@/lib/cn';

/*
 * Navigation feedback (design.md §3.7): every link or router push that waits reports to one
 * store, and the progress line along the bottom of the top bar runs while anything is pending.
 */

type Listener = () => void;

function createNavigationProgress() {
  let count = 0;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((listener) => listener());
  return {
    start() {
      count += 1;
      emit();
    },
    stop() {
      count = Math.max(0, count - 1);
      emit();
    },
    reset() {
      count = 0;
      emit();
    },
    pending: () => count,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const navigationProgress = createNavigationProgress();

function useNavigationPending(): boolean {
  return useSyncExternalStore(
    navigationProgress.subscribe,
    () => navigationProgress.pending() > 0,
    () => false,
  );
}

/** Reports a pending flag to the store for as long as it is true. */
function useReportPending(pending: boolean) {
  useEffect(() => {
    if (!pending) return;
    navigationProgress.start();
    return () => navigationProgress.stop();
  }, [pending]);
}

type LineState = 'idle' | 'loading' | 'done';

/** A 3 px brand bar; place it inside a positioned top bar. Announces loading politely. */
export function ProgressLine({ className }: { className?: string }) {
  const pending = useNavigationPending();
  const [state, setState] = useState<LineState>('idle');
  const wasPending = useRef(false);
  const { lang } = useLanguage();

  useEffect(() => {
    if (pending) {
      wasPending.current = true;
      setState('loading');
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;
    setState('done');
    const timer = window.setTimeout(() => setState('idle'), 400);
    return () => window.clearTimeout(timer);
  }, [pending]);

  return (
    <>
      <div
        data-testid="progress-line"
        data-state={state}
        aria-hidden="true"
        className={cn(
          'progress-line pointer-events-none absolute inset-x-[18px] bottom-0 h-[3px] overflow-hidden rounded-[3px]',
          className,
        )}
      />
      <div role="status" aria-live="polite" className="sr-only">
        {state === 'loading' ? (lang === 'bn' ? 'লোড হচ্ছে…' : 'Loading…') : ''}
      </div>
    </>
  );
}

/** Resets any leaked navigation progress count after a route change settles. */
export function NavigationResetObserver() {
  const pathname = usePathname();
  const prev = useRef(pathname);
  useEffect(() => {
    if (prev.current === pathname) return;
    prev.current = pathname;
    navigationProgress.reset();
  }, [pathname]);
  return null;
}
/**
 * Mounted inside route skeletons (`loading.tsx`): prefetched navigations skip `useLinkStatus`,
 * so the route skeleton itself keeps the progress line running until the page arrives.
 */
export function RouteLoadingSignal() {
  useReportPending(true);
  return null;
}

export type NavLinkPendingStyle = 'none' | 'veil' | 'button' | 'subtle';

/** Rendered inside a `Link`; reports its pending state and renders mode-specific feedback. */
function LinkPending({
  mode,
  onPendingChange,
  children,
}: {
  mode: NavLinkPendingStyle;
  onPendingChange: (pending: boolean) => void;
  children: React.ReactNode;
}) {
  const { pending } = useLinkStatus();
  useReportPending(pending);
  useEffect(() => {
    onPendingChange(pending);
    return () => onPendingChange(false);
  }, [pending, onPendingChange]);

  if (mode === 'button') {
    return (
      <>
        <span
          className={cn(
            'inline-flex items-center justify-center gap-2 transition-[opacity,transform] duration-[var(--t)] ease-[var(--ease)]',
            pending && '-translate-y-1 opacity-0',
          )}
        >
          {children}
        </span>
        <span
          data-spinner={pending ? 'true' : undefined}
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 grid place-items-center transition-[opacity,transform] duration-[var(--t)] ease-[var(--ease)]',
            pending ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0',
          )}
        >
          {pending ? <LoaderCircle className="size-5 animate-spin" /> : null}
        </span>
      </>
    );
  }

  if (mode === 'veil') {
    return (
      <>
        {children}
        <span
          aria-hidden="true"
          data-pending-veil={pending ? 'true' : undefined}
          className={cn(
            'pointer-events-none absolute inset-0 z-10 grid place-items-center bg-surface/55 transition-opacity duration-[var(--t)]',
            pending ? 'opacity-100' : 'opacity-0',
          )}
        >
          {pending ? (
            <span className="size-7 animate-spin rounded-full border-[3px] border-primary/25 border-t-primary" />
          ) : null}
        </span>
      </>
    );
  }

  return <>{children}</>;
}

type NavLinkProps = React.ComponentProps<typeof Link> & {
  /** Draw a loading veil over the link (cards with a photo). Shorthand for `pendingStyle="veil"`. */
  veil?: boolean;
  /** Visual feedback while navigation is pending. Defaults to `'veil'` when `veil` is set, else `'subtle'`. */
  pendingStyle?: NavLinkPendingStyle;
};

/** A `Link` that drives the progress line and control-level pending feedback. */
export function NavLink({
  veil = false,
  pendingStyle,
  className,
  onClick,
  children,
  'aria-busy': ariaBusyProp,
  ...props
}: NavLinkProps) {
  const mode: NavLinkPendingStyle = pendingStyle ?? (veil ? 'veil' : 'subtle');
  const [pending, setPending] = useState(false);
  const clickedRef = useRef(false);
  const busy = pending || Boolean(ariaBusyProp);

  useEffect(() => {
    if (!pending) clickedRef.current = false;
  }, [pending]);

  return (
    <Link
      {...props}
      data-pending={busy ? 'true' : undefined}
      aria-busy={busy ? 'true' : undefined}
      aria-disabled={busy ? 'true' : undefined}
      className={cn(
        (mode === 'button' || mode === 'veil') && 'relative',
        mode === 'subtle' && busy && 'opacity-70 transition-opacity duration-[var(--t-fast)]',
        className,
      )}
      onClick={(event) => {
        if (pending || clickedRef.current) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
        if (!event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          clickedRef.current = true;
          window.setTimeout(() => {
            clickedRef.current = false;
          }, 800);
        }
      }}
    >
      <LinkPending mode={mode} onPendingChange={setPending}>
        {children}
      </LinkPending>
    </Link>
  );
}

/** `router.push` / `replace` / `refresh` inside a transition, reported to the progress line. */
export function useNavigate() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useReportPending(pending);
  const push = useCallback(
    (href: string, options?: { scroll?: boolean }) =>
      startTransition(() => (options ? router.push(href, options) : router.push(href))),
    [router],
  );
  const replace = useCallback(
    (href: string, options?: { scroll?: boolean }) =>
      startTransition(() => (options ? router.replace(href, options) : router.replace(href))),
    [router],
  );
  const refresh = useCallback(() => startTransition(() => router.refresh()), [router]);
  return useMemo(() => ({ pending, push, replace, refresh }), [pending, push, replace, refresh]);
}

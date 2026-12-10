'use client';

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { useRouter } from 'next/navigation';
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

/**
 * Mounted inside route skeletons (`loading.tsx`): prefetched navigations skip `useLinkStatus`,
 * so the route skeleton itself keeps the progress line running until the page arrives.
 */
export function RouteLoadingSignal() {
  useReportPending(true);
  return null;
}

/** Rendered inside a `Link`; reports its pending state and can draw a veil over a card. */
function LinkPending({ veil }: { veil: boolean }) {
  const { pending } = useLinkStatus();
  useReportPending(pending);
  if (!veil) return null;
  return (
    <span
      aria-hidden="true"
      data-pending-veil={pending || undefined}
      className={cn(
        'pointer-events-none absolute inset-0 z-10 grid place-items-center bg-surface/55 transition-opacity duration-[var(--t)]',
        pending ? 'opacity-100' : 'opacity-0',
      )}
    >
      {pending ? (
        <span className="size-7 animate-spin rounded-full border-[3px] border-primary/25 border-t-primary" />
      ) : null}
    </span>
  );
}

type NavLinkProps = React.ComponentProps<typeof Link> & {
  /** Draw a loading veil over the link (cards with a photo). The link must be positioned. */
  veil?: boolean;
};

/** A `Link` that drives the progress line and, for cards, a pending veil. */
export function NavLink({ veil = false, children, ...props }: NavLinkProps) {
  return (
    <Link {...props}>
      {children}
      <LinkPending veil={veil} />
    </Link>
  );
}

/** `router.push` / `replace` inside a transition, reported to the progress line. */
export function useNavigate() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useReportPending(pending);
  return {
    pending,
    push: (href: string) => startTransition(() => router.push(href)),
    replace: (href: string) => startTransition(() => router.replace(href)),
  };
}

'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CircleCheck, CircleX, Info } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

type Tone = 'success' | 'info' | 'danger';

interface SnackAction {
  label: string;
  onClick: () => void;
}

interface Snack {
  id: number;
  message: string;
  tone: Tone;
  action?: SnackAction;
  leaving?: boolean;
}

interface ToastApi {
  push: (message: string, tone?: Tone, action?: SnackAction) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used inside ToastProvider');
  return value;
}

const ICONS = { success: CircleCheck, info: Info, danger: CircleX } as const;

/** Visible time (design.md §3.7): 3 s, or 6 s when the toast offers an action such as Undo. */
const SHOW_MS = 3000;
const SHOW_WITH_ACTION_MS = 6000;
/** Matches --t: the leave transition before the toast is removed. */
const LEAVE_MS = 260;

/** Toast: springs in from under the top bar with an icon and one line; optional Undo. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [snacks, setSnacks] = useState<Snack[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setSnacks((current) =>
      current.map((snack) => (snack.id === id ? { ...snack, leaving: true } : snack)),
    );
    window.setTimeout(
      () => setSnacks((current) => current.filter((snack) => snack.id !== id)),
      LEAVE_MS,
    );
  }, []);

  const push = useCallback(
    (message: string, tone: Tone = 'info', action?: SnackAction) => {
      const id = nextId.current++;
      setSnacks((current) => [...current.slice(-2), { id, message, tone, action }]);
      window.setTimeout(() => dismiss(id), action ? SHOW_WITH_ACTION_MS : SHOW_MS);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[calc(12px+var(--topbar-h)+10px)] z-[300] flex flex-col items-center gap-2 px-4"
      >
        {snacks.map((snack) => {
          const Icon = ICONS[snack.tone];
          return (
            <div
              key={snack.id}
              data-leaving={snack.leaving || undefined}
              className="toast pointer-events-auto flex min-h-12 w-full max-w-md items-center gap-3 rounded-float bg-glass-strong px-4 py-2 text-body-sm text-ink shadow-3 ring-1 ring-line"
            >
              <Icon
                aria-hidden
                data-toast-icon={snack.tone}
                className={cn(
                  'size-5 flex-none',
                  snack.tone === 'success' && 'text-success',
                  snack.tone === 'info' && 'text-primary',
                  snack.tone === 'danger' && 'text-danger',
                )}
              />
              <span className="flex-1">{snack.message}</span>
              {snack.action ? (
                <button
                  type="button"
                  onClick={() => {
                    snack.action?.onClick();
                    dismiss(snack.id);
                  }}
                  className="-mr-2 h-11 rounded-sm px-3 text-label text-primary underline-offset-2 hover:underline"
                >
                  {snack.action.label}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

'use client';

import { forwardRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { LoaderCircle } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { buttonClass, RIPPLE_VARIANTS, type ButtonSize, type ButtonVariant } from './button-styles';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** The action is in flight: keep the width, show a spinner, be aria-busy and inert. */
  pending?: boolean;
  /** Legacy name for `pending`. */
  loading?: boolean;
  block?: boolean;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

let rippleId = 0;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    pending: pendingProp = false,
    loading = false,
    block,
    className,
    children,
    disabled,
    type,
    onClick,
    onPointerDown,
    ...rest
  },
  ref,
) {
  const form = useFormStatus();
  const resolvedType = type ?? 'button';
  const pending = pendingProp || loading || (resolvedType === 'submit' && form.pending);
  const [ripples, setRipples] = useState<Ripple[]>([]);

  function handlePointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    onPointerDown?.(event);
    if (pending || disabled || !RIPPLE_VARIANTS.has(variant)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = {
      id: ++rippleId,
      x: event.clientX - rect.left - size / 2,
      y: event.clientY - rect.top - size / 2,
      size,
    };
    setRipples((list) => [...list, ripple]);
    // Removed by timer, not animationend: under reduced motion the animation never runs.
    window.setTimeout(() => setRipples((list) => list.filter((r) => r.id !== ripple.id)), 600);
  }

  return (
    <button
      ref={ref}
      type={resolvedType}
      disabled={disabled}
      aria-busy={pending || undefined}
      aria-disabled={pending || undefined}
      inert={pending || undefined}
      data-pending={pending || undefined}
      className={buttonClass(variant, size, cn(block && 'w-full', className))}
      onPointerDown={handlePointerDown}
      onClick={(event) => {
        if (pending) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      {...rest}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          data-ripple
          aria-hidden
          className="pointer-events-none absolute -z-10 animate-ripple rounded-full bg-current opacity-0"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
      <span
        className={cn(
          'inline-flex items-center justify-center gap-2 transition-[opacity,transform] duration-[var(--t)] ease-[var(--ease)]',
          pending && '-translate-y-1 opacity-0',
        )}
      >
        {children}
      </span>
      <span
        data-spinner={pending || undefined}
        aria-hidden
        className={cn(
          'absolute inset-0 grid place-items-center transition-[opacity,transform] duration-[var(--t)] ease-[var(--ease)]',
          pending ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0',
        )}
      >
        {pending ? <LoaderCircle className="size-5 animate-spin" /> : null}
      </span>
    </button>
  );
});

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'ghost' | 'secondary' | 'primary';
}

/** Square 44 px button with a required accessible label. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = 'ghost', className, children, type, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-11 flex-none items-center justify-center rounded-full transition-[background-color,transform] duration-[var(--t-fast)] active:scale-95 disabled:opacity-50',
        variant === 'ghost' && 'text-fg hover:bg-surface-alt',
        variant === 'secondary' &&
          'bg-surface text-fg shadow-1 ring-1 ring-line hover:bg-surface-alt',
        variant === 'primary' && 'bg-action-bg text-action-fg hover:bg-primary-press',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

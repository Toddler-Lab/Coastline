import { cn } from '@/lib/cn';

/* Server-safe button styles, shared by `Button` and links styled as buttons. */

export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BASE =
  'relative isolate inline-flex select-none items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-button text-label transition-[background-color,border-color,color,transform,box-shadow] duration-[var(--t-fast)] ease-[var(--ease)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none';

/* DESIGN.md components: button-primary / secondary / ghost / danger. */
const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-action-bg text-action-fg shadow-action hover:-translate-y-px hover:bg-primary-press',
  secondary: 'bg-surface text-ink shadow-1 ring-1 ring-line hover:bg-surface-alt',
  text: 'text-primary hover:bg-primary-soft',
  ghost: 'text-primary hover:bg-primary-soft',
  danger: 'bg-danger text-on-primary font-bold hover:brightness-110',
};

/* `sm` keeps a 36 px height for dense staff tables only; visitor controls use md or lg. */
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 min-w-9 px-3 text-[14px]',
  md: 'h-12 min-w-12 px-[22px]',
  lg: 'h-16 min-w-16 rounded-[20px] px-7 text-[16px]',
};

export function buttonClass(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

/** Filled variants get the press ripple (design.md §3.7). */
export const RIPPLE_VARIANTS: ReadonlySet<ButtonVariant> = new Set(['primary', 'danger']);

import { NavLink } from '@/components/ui/progress-line';
import { cn } from '@/lib/cn';

/** The v3 mark: a red sun over two waves on flag green (DESIGN.md, ADR-004). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn('size-[34px]', className)}>
      <rect width="40" height="40" rx="12" fill="#006A4E" />
      <circle cx="20" cy="18" r="7.5" fill="#E8303F" />
      <path
        d="M0 23.5c4 0 6-2.6 10-2.6s6 2.6 10 2.6 6-2.6 10-2.6 6 2.6 10 2.6V40H0Z"
        fill="#006A4E"
      />
      <path
        d="M5 23.5c2.6 0 3.4-2.6 6.6-2.6s4 2.6 8.4 2.6 5.2-2.6 8.4-2.6 4 2.6 6.6 2.6"
        stroke="#fff"
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M9 30c2.2 0 2.8-1.9 5.5-1.9s3.3 1.9 5.5 1.9 2.8-1.9 5.5-1.9 3.3 1.9 5.5 1.9"
        stroke="#fff"
        strokeOpacity=".55"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({
  href = '/',
  label = 'Coastline',
  className,
}: {
  href?: string;
  label?: string;
  className?: string;
}) {
  return (
    <NavLink pendingStyle="none"
      href={href}
      className={cn('inline-flex h-11 items-center gap-2 rounded-sm pr-2 text-title-sm', className)}
      aria-label={`${label} home`}
    >
      <LogoMark />
      <span aria-hidden>{label}</span>
    </NavLink>
  );
}

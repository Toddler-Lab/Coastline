'use client';
import { NavLink } from '@/components/ui/progress-line';

import type { ListingType, PortalBookingEngine, SessionUser } from '@coastline/api-contracts';
import { Notice } from '@/components/ui/feedback-states';
import { useSession } from '@/components/patterns/session';
import { StaffPage } from './staff-page-shell';

export const SERVICE_TYPE_LABEL: Record<ListingType, string> = {
  DINING: 'Dining',
  STAY: 'Stays',
  SUNBED: 'Sunbeds',
  RIDE: 'Rides',
  PHOTOGRAPHER: 'Photo studio',
  ACTIVITY: 'Activities',
  TOUR: 'Tours',
  BOAT: 'Boats',
  TICKET: 'Tickets',
  GUIDE: 'Guides',
  SHOPPING: 'Shopping',
  FACILITY: 'Facilities',
};

export const SLOT_SERVICE_TYPES: ListingType[] = ['ACTIVITY', 'TOUR', 'BOAT', 'TICKET', 'RIDE'];

/** Extracts all approved `ListingType`s for a provider user (`null` for ADMIN). */
export function getApprovedServiceTypes(
  user: SessionUser | null | undefined,
): ListingType[] | null {
  if (!user) return [];
  if (user.role === 'ADMIN') return null;
  if (user.role !== 'PROVIDER') return [];
  const types = new Set<ListingType>();
  for (const membership of user.providers ?? []) {
    if (membership.status && membership.status !== 'APPROVED') continue;
    for (const t of membership.serviceTypes ?? []) {
      types.add(t);
    }
  }
  return Array.from(types);
}

/** Whether the user is allowed to access a provider section requiring any of `required`. */
export function hasApprovedServiceType(
  user: SessionUser | null | undefined,
  required: ListingType[],
): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'PROVIDER') return false;
  const owned = getApprovedServiceTypes(user) ?? [];
  return required.some((t) => owned.includes(t));
}

/** Maps a provider's approved `ListingType`s to the booking engines they operate. */
export function enginesForServiceTypes(types: ListingType[] | null): PortalBookingEngine[] {
  if (types === null) {
    return ['SUNBED', 'STAY', 'TABLE', 'FOOD', 'OFFERING', 'PHOTO_JOB', 'RIDE_JOB'];
  }
  const engines = new Set<PortalBookingEngine>();
  for (const t of types) {
    if (t === 'DINING') {
      engines.add('TABLE');
      engines.add('FOOD');
    } else if (t === 'STAY') {
      engines.add('STAY');
    } else if (t === 'SUNBED') {
      engines.add('SUNBED');
    } else if (t === 'RIDE') {
      engines.add('RIDE_JOB');
      engines.add('OFFERING');
    } else if (t === 'PHOTOGRAPHER') {
      engines.add('PHOTO_JOB');
    } else {
      engines.add('OFFERING');
    }
  }
  return Array.from(engines);
}

/** Short human-readable vertical label for a provider user (e.g. "Dining", "Rides", "Activities · Boats"). */
export function providerVerticalSummary(
  providers: SessionUser['providers'] | undefined,
): string | null {
  if (!providers || providers.length === 0) return null;
  const types = Array.from(new Set(providers.flatMap((p) => p.serviceTypes ?? [])));
  if (types.length === 0) return null;
  const labels = types.slice(0, 2).map((t) => SERVICE_TYPE_LABEL[t] ?? t);
  return types.length > 2 ? `${labels.join(' · ')} +${types.length - 2}` : labels.join(' · ');
}

/**
 * Client-side route guard for vertical-specific provider pages (e.g. `/provider/orders`
 * for `DINING`, `/provider/rides` for `RIDE`, `/provider/requests` for `PHOTOGRAPHER`).
 * Enforces the same capability boundary in the UI as the API's `assertServiceType`.
 */
export function ProviderServiceGate({
  required,
  sectionTitle,
  children,
}: {
  required: ListingType[];
  sectionTitle: string;
  children: React.ReactNode;
}) {
  const { user } = useSession();
  if (!user) return <>{children}</>;

  if (!hasApprovedServiceType(user, required)) {
    const neededLabels = required.map((t) => SERVICE_TYPE_LABEL[t] ?? t).join(' / ');
    return (
      <StaffPage title={sectionTitle}>
        <Notice tone="warn" title={`${sectionTitle} is only for ${neededLabels} providers`}>
          <p className="mb-3">
            Your provider account is scoped strictly to your approved service vertical(s). If you
            expand into {neededLabels}, Coastline Admin can approve that service type on your
            provider profile.
          </p>
          <NavLink
            href="/provider"
            className="inline-flex h-10 items-center rounded-sm border border-line bg-surface px-4 text-label text-fg hover:bg-surface-alt"
          >
            Back to your provider dashboard
          </NavLink>
        </Notice>
      </StaffPage>
    );
  }

  return <>{children}</>;
}

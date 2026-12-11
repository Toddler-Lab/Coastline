import type { ListingType, SessionUser } from '@coastline/api-contracts';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  Car,
  ChefHat,
  ClipboardList,
  Flag,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  MapPinned,
  PackageSearch,
  Receipt,
  ScanLine,
  ScrollText,
  Settings,
  Star,
  Store,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from '@/components/ui/icons';
import type { Workspace } from '@/components/patterns/session';
import { SLOT_SERVICE_TYPES } from './provider-service-gate';

/*
 * Portal navigation (design.md §5.4). Pure data, so grouping, the compact bottom bars and the
 * provider service-type filter are tested without rendering the shell.
 */

export type StaffWorkspace = Exclude<Workspace, 'visitor'>;

export interface NavText {
  en: string;
  bn: string;
}

export interface NavItem {
  href: string;
  label: NavText;
  /** A shorter or task-named label for the compact bottom bar (admin Approvals, Help desk). */
  compactLabel?: NavText;
  /** Icon in the bottom bar when it differs from the sidebar icon. */
  compactIcon?: LucideIcon;
  icon: LucideIcon;
  /** Provider only: shown when the provider holds one of these types (always for ADMIN). */
  serviceTypes?: ListingType[];
}

export interface NavGroup {
  id: string;
  /** `null` renders the group without a heading (Today, Overview, Lost & found). */
  label: NavText | null;
  items: NavItem[];
}

const LOST_FOUND: NavText = { en: 'Lost & found', bn: 'হারানো ও প্রাপ্তি' };
const BOOKINGS: NavText = { en: 'Bookings', bn: 'বুকিং' };
const LISTINGS: NavText = { en: 'Listings', bn: 'লিস্টিং' };
const REVIEWS: NavText = { en: 'Reviews', bn: 'রিভিউ' };
const ALERTS: NavText = { en: 'Alerts', bn: 'সতর্কতা' };
const COMPLAINTS: NavText = { en: 'Complaints', bn: 'অভিযোগ' };

export const WORKSPACE_NAV: Record<StaffWorkspace, NavGroup[]> = {
  provider: [
    {
      id: 'today',
      label: null,
      items: [{ href: '/provider', label: { en: 'Today', bn: 'আজ' }, icon: LayoutDashboard }],
    },
    {
      id: 'sell',
      label: { en: 'Sell', bn: 'বিক্রি' },
      items: [
        { href: '/provider/listings', label: LISTINGS, icon: Store },
        {
          href: '/provider/calendar',
          label: { en: 'Calendar', bn: 'ক্যালেন্ডার' },
          icon: CalendarDays,
          serviceTypes: SLOT_SERVICE_TYPES,
        },
        {
          href: '/provider/orders',
          label: { en: 'Kitchen', bn: 'কিচেন' },
          icon: ChefHat,
          serviceTypes: ['DINING'],
        },
        {
          href: '/provider/requests',
          label: { en: 'Photo studio', bn: 'ফটো স্টুডিও' },
          icon: Camera,
          serviceTypes: ['PHOTOGRAPHER'],
        },
        {
          href: '/provider/rides',
          label: { en: 'Ride bids', bn: 'রাইড বিড' },
          icon: Car,
          serviceTypes: ['RIDE'],
        },
      ],
    },
    {
      id: 'customers',
      label: { en: 'Customers', bn: 'গ্রাহক' },
      items: [
        { href: '/provider/bookings', label: BOOKINGS, icon: ClipboardList },
        { href: '/provider/inbox', label: { en: 'Inbox', bn: 'ইনবক্স' }, icon: Inbox },
        { href: '/provider/reviews', label: REVIEWS, icon: Star },
      ],
    },
    {
      id: 'money',
      label: { en: 'Money', bn: 'টাকা' },
      items: [{ href: '/provider/earnings', label: { en: 'Earnings', bn: 'আয়' }, icon: Wallet }],
    },
    {
      id: 'lost-found',
      label: null,
      items: [{ href: '/provider/lost-found', label: LOST_FOUND, icon: PackageSearch }],
    },
  ],
  desk: [
    {
      id: 'desk',
      label: null,
      items: [
        { href: '/desk', label: { en: 'Scan', bn: 'স্ক্যান' }, icon: ScanLine },
        { href: '/desk/arrivals', label: { en: 'Arrivals', bn: 'আগমন' }, icon: ListChecks },
        { href: '/desk/alerts', label: ALERTS, icon: Bell },
        { href: '/desk/lost-found', label: LOST_FOUND, icon: PackageSearch },
        { href: '/desk/complaints', label: COMPLAINTS, icon: Flag },
      ],
    },
  ],
  admin: [
    {
      id: 'overview',
      label: null,
      items: [
        { href: '/admin', label: { en: 'Overview', bn: 'সারসংক্ষেপ' }, icon: LayoutDashboard },
      ],
    },
    {
      id: 'catalogue',
      label: { en: 'Catalogue', bn: 'ক্যাটালগ' },
      items: [
        {
          href: '/admin/destinations',
          label: { en: 'Destinations', bn: 'গন্তব্য' },
          icon: MapPinned,
        },
        {
          href: '/admin/providers',
          label: { en: 'Providers', bn: 'প্রোভাইডার' },
          compactLabel: { en: 'Approvals', bn: 'অনুমোদন' },
          compactIcon: UserCheck,
          icon: Store,
        },
        { href: '/admin/listings', label: LISTINGS, icon: ListChecks },
        { href: '/admin/reviews', label: REVIEWS, icon: Star },
      ],
    },
    {
      id: 'operations',
      label: { en: 'Operations', bn: 'অপারেশন' },
      items: [
        { href: '/admin/bookings', label: BOOKINGS, icon: BookOpen },
        { href: '/admin/alerts', label: ALERTS, icon: Bell },
        { href: '/admin/lost-found', label: LOST_FOUND, icon: PackageSearch },
        {
          href: '/admin/complaints',
          label: COMPLAINTS,
          compactLabel: { en: 'Help desk', bn: 'হেল্প ডেস্ক' },
          compactIcon: LifeBuoy,
          icon: Flag,
        },
      ],
    },
    {
      id: 'finance',
      label: { en: 'Finance', bn: 'অর্থ' },
      items: [
        { href: '/admin/payments', label: { en: 'Payments', bn: 'পেমেন্ট' }, icon: Receipt },
        { href: '/admin/payouts', label: { en: 'Payouts', bn: 'পেআউট' }, icon: Wallet },
      ],
    },
    {
      id: 'system',
      label: { en: 'System', bn: 'সিস্টেম' },
      items: [
        {
          href: '/admin/users',
          label: { en: 'Users & roles', bn: 'ব্যবহারকারী ও ভূমিকা' },
          icon: Users,
        },
        { href: '/admin/settings', label: { en: 'Settings', bn: 'সেটিংস' }, icon: Settings },
        { href: '/admin/audit', label: { en: 'Audit log', bn: 'অডিট লগ' }, icon: ScrollText },
      ],
    },
  ],
};

/** The compact bottom bar's links, in order; More follows them (design.md §5.4). */
export const WORKSPACE_COMPACT: Record<StaffWorkspace, string[]> = {
  provider: ['/provider', '/provider/bookings', '/provider/listings', '/provider/inbox'],
  desk: ['/desk', '/desk/arrivals', '/desk/alerts', '/desk/lost-found'],
  admin: ['/admin', '/admin/providers', '/admin/complaints'],
};

function ownedServiceTypes(user: SessionUser | null | undefined): Set<ListingType> {
  return new Set((user?.providers ?? []).flatMap((provider) => provider.serviceTypes ?? []));
}

/**
 * The sidebar groups this user sees. Provider tools tied to a service type show only to providers
 * holding that type; an ADMIN, or a provider with no types yet, sees every tool.
 */
export function visibleGroups(
  workspace: StaffWorkspace,
  user: SessionUser | null | undefined,
): NavGroup[] {
  const owned = ownedServiceTypes(user);
  const showAll = workspace !== 'provider' || user?.role === 'ADMIN' || owned.size === 0;
  return WORKSPACE_NAV[workspace]
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => showAll || !item.serviceTypes || item.serviceTypes.some((t) => owned.has(t)),
      ),
    }))
    .filter((group) => group.items.length > 0);
}

/** The compact bar's items for this user, with their compact labels applied. */
export function compactItems(
  workspace: StaffWorkspace,
  user: SessionUser | null | undefined,
): NavItem[] {
  const items = visibleGroups(workspace, user).flatMap((group) => group.items);
  return WORKSPACE_COMPACT[workspace].flatMap((href) => {
    const item = items.find((candidate) => candidate.href === href);
    if (!item) return [];
    return [
      {
        ...item,
        label: item.compactLabel ?? item.label,
        icon: item.compactIcon ?? item.icon,
      },
    ];
  });
}

/** Today and Overview match only their own path; other items also match their sub-pages. */
export function isNavActive(pathname: string, href: string, workspace: StaffWorkspace): boolean {
  return href === `/${workspace}`
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

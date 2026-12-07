import type {
  AuditEventDto,
  DestinationAccent,
  DestinationContentDto,
  EmergencyContactKind,
  HotelRoomStatus,
  PaymentMethod,
  ProviderMemberRole,
  Role,
  SpotAlertKind,
  SpotAlertSeverity,
  SpotContentDto,
  SpotKind,
  SunbedStatus,
} from './index';
import type {
  BookingMode,
  CancellationPolicyDto,
  ListingStatus,
  ListingType,
  OfferingDto,
  OfferingPriceUnit,
  OfferingSlotDto,
} from './offerings';

/* -------------------------------------------------------------------------- */
/* Provider statuses & decisions                                              */
/* -------------------------------------------------------------------------- */

export const PROVIDER_STATUSES = [
  'APPLIED',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
] as const;
export type ProviderStatus = (typeof PROVIDER_STATUSES)[number];

export const PROVIDER_DECISIONS = [
  'approve',
  'request-changes',
  'reject',
  'suspend',
  'reinstate',
] as const;
export type ProviderDecisionAction = (typeof PROVIDER_DECISIONS)[number];

export const LISTING_DECISIONS = [
  'approve',
  'request-changes',
  'reject',
  'suspend',
  'reinstate',
] as const;
export type ListingDecisionAction = (typeof LISTING_DECISIONS)[number];

export const LISTING_REVISION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type ListingRevisionStatus = (typeof LISTING_REVISION_STATUSES)[number];

export const PORTAL_BOOKING_ENGINES = [
  'SUNBED',
  'STAY',
  'TABLE',
  'FOOD',
  'OFFERING',
  'PHOTO_JOB',
  'RIDE_JOB',
] as const;
export type PortalBookingEngine = (typeof PORTAL_BOOKING_ENGINES)[number];

/* -------------------------------------------------------------------------- */
/* Admin overview                                                             */
/* -------------------------------------------------------------------------- */

export interface AdminEngineMetricDto {
  engine: PortalBookingEngine;
  bookingsCount: number;
  grossMinor: number;
}

export interface AdminDestinationMetricDto {
  id: string;
  slug: string;
  name: string;
  accent: DestinationAccent;
  isActive: boolean;
  spotCount: number;
  activeListingsCount: number;
  providersCount: number;
  activeAlertsCount: number;
}

export interface AdminPlatformOverviewDto {
  date: string;
  currency: string;
  paymentProvider: string;
  totalBookingsToday: number;
  grossRecordedMinor: number;
  refundedMinor: number;
  activeProviders: number;
  pendingProviderApprovals: number;
  pendingListingReviews: number;
  pendingRevisions: number;
  disputedJobs: number;
  activeAlerts: number;
  byEngine: AdminEngineMetricDto[];
  byDestination: AdminDestinationMetricDto[];
}

/* -------------------------------------------------------------------------- */
/* Admin Places, Spots, Contacts & Alerts CRUD                                */
/* -------------------------------------------------------------------------- */

export interface AdminEmergencyContactDto {
  id: string;
  destinationId: string;
  label: string;
  labelBn: string | null;
  phone: string;
  kind: EmergencyContactKind;
  sortOrder: number;
}

export interface AdminSpotDto {
  id: string;
  destinationId: string;
  slug: string;
  name: string;
  nameBn: string | null;
  kind: SpotKind;
  description: string | null;
  latitude: number;
  longitude: number;
  openHours: { open: number; close: number } | null;
  entryInfo: string | null;
  content: SpotContentDto;
  sortOrder: number;
  isActive: boolean;
  beachPointCode: string | null;
  listingCount: number;
}

export interface AdminDestinationDto {
  id: string;
  slug: string;
  name: string;
  nameBn: string | null;
  tagline: string;
  description: string | null;
  accent: DestinationAccent;
  latitude: number;
  longitude: number;
  mapZoom: number;
  content: DestinationContentDto;
  sortOrder: number;
  isActive: boolean;
  spotCount: number;
  activeListingCount: number;
  activeAlertCount: number;
}

export interface AdminDestinationDetailDto extends AdminDestinationDto {
  spots: AdminSpotDto[];
  emergencyContacts: AdminEmergencyContactDto[];
  alerts: PortalAlertDto[];
}

export interface CreateDestinationRequest {
  slug: string;
  name: string;
  nameBn?: string | null;
  tagline: string;
  description?: string | null;
  accent?: DestinationAccent;
  latitude: number;
  longitude: number;
  mapZoom?: number;
  content?: Partial<DestinationContentDto>;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateDestinationRequest {
  name?: string;
  nameBn?: string | null;
  tagline?: string;
  description?: string | null;
  accent?: DestinationAccent;
  latitude?: number;
  longitude?: number;
  mapZoom?: number;
  content?: Partial<DestinationContentDto>;
  sortOrder?: number;
  isActive?: boolean;
}

export interface CreateSpotRequest {
  slug: string;
  name: string;
  nameBn?: string | null;
  kind: SpotKind;
  description?: string | null;
  latitude: number;
  longitude: number;
  openHours?: { open: number; close: number } | null;
  entryInfo?: string | null;
  content?: Partial<SpotContentDto>;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateSpotRequest {
  name?: string;
  nameBn?: string | null;
  kind?: SpotKind;
  description?: string | null;
  latitude?: number;
  longitude?: number;
  openHours?: { open: number; close: number } | null;
  entryInfo?: string | null;
  content?: Partial<SpotContentDto>;
  sortOrder?: number;
  isActive?: boolean;
}

export interface ReorderSpotsRequest {
  spotIds: string[];
}

export interface UpsertEmergencyContactRequest {
  label: string;
  labelBn?: string | null;
  phone: string;
  kind: EmergencyContactKind;
  sortOrder?: number;
}

export interface PortalAlertDto {
  id: string;
  destinationId: string;
  destinationSlug: string;
  destinationName: string;
  spotId: string | null;
  spotSlug: string | null;
  spotName: string | null;
  kind: SpotAlertKind;
  severity: SpotAlertSeverity;
  title: string;
  body: string | null;
  startsAt: string;
  endsAt: string | null;
  isActiveNow: boolean;
  createdByName: string | null;
  createdAt: string;
}

export interface CreatePortalAlertRequest {
  destinationId: string;
  spotId?: string | null;
  kind: SpotAlertKind;
  severity: SpotAlertSeverity;
  title: string;
  body?: string | null;
  startsAt?: string;
  endsAt?: string | null;
}

/* -------------------------------------------------------------------------- */
/* Providers & onboarding                                                     */
/* -------------------------------------------------------------------------- */

export interface ProviderServiceTypeDto {
  id: string;
  listingType: ListingType;
  status: ProviderStatus;
}

export interface ProviderMemberSummaryDto {
  id: string;
  userId: string;
  name: string;
  email: string | null;
  role: ProviderMemberRole;
  createdAt: string;
}

export interface AdminProviderSummaryDto {
  id: string;
  publicId: string;
  name: string;
  nameBn: string | null;
  kindSummary: string | null;
  destinationId: string;
  destinationSlug: string;
  destinationName: string;
  phone: string | null;
  email: string | null;
  status: ProviderStatus;
  reviewNote: string | null;
  payoutMethodLabel: string | null;
  verifiedAt: string | null;
  commissionOverrideBps: number | null;
  serviceTypes: ProviderServiceTypeDto[];
  memberCount: number;
  listingCount: number;
  createdAt: string;
}

export interface AdminProviderDetailDto extends AdminProviderSummaryDto {
  about: string | null;
  documentMediaIds: string[];
  members: ProviderMemberSummaryDto[];
  listings: PortalListingSummaryDto[];
}

export interface ProviderApplicationRequest {
  name: string;
  nameBn?: string | null;
  kindSummary?: string | null;
  destinationId: string;
  phone: string;
  email?: string | null;
  about?: string | null;
  payoutMethodLabel?: string | null;
  serviceTypes: ListingType[];
  documentMediaIds?: string[];
}

export interface UpdateProviderProfileRequest {
  name?: string;
  nameBn?: string | null;
  kindSummary?: string | null;
  phone?: string | null;
  email?: string | null;
  about?: string | null;
  payoutMethodLabel?: string | null;
}

export interface ProviderDecisionRequest {
  action: ProviderDecisionAction;
  reason?: string;
  commissionOverrideBps?: number | null;
}

export interface UpsertProviderServiceTypeRequest {
  listingType: ListingType;
  status: ProviderStatus;
}

export interface UpsertProviderMemberRequest {
  userId: string;
  role: ProviderMemberRole;
}

/* -------------------------------------------------------------------------- */
/* Unified listings, revisions & engine inventory                             */
/* -------------------------------------------------------------------------- */

export interface ApprovalDiffFieldDto {
  field: string;
  label: string;
  before: string;
  after: string;
  changed: boolean;
}

export interface ListingRevisionDto {
  id: string;
  listingId: string;
  listingPublicId: string;
  listingSlug: string;
  listingTitle: string;
  listingType: ListingType;
  providerId: string;
  providerName: string;
  destinationName: string;
  status: ListingRevisionStatus;
  submittedBy: string;
  submittedByName: string | null;
  reviewedBy: string | null;
  reason: string | null;
  payload: Record<string, unknown>;
  diff: ApprovalDiffFieldDto[];
  createdAt: string;
  updatedAt: string;
}

export interface PortalListingSummaryDto {
  id: string;
  publicId: string;
  slug: string;
  type: ListingType;
  bookingMode: BookingMode;
  status: ListingStatus;
  statusReason: string | null;
  title: string;
  titleBn: string | null;
  summary: string;
  providerId: string;
  providerName: string;
  providerStatus: ProviderStatus;
  destinationId: string;
  destinationSlug: string;
  destinationName: string;
  spotId: string | null;
  spotName: string | null;
  fromPriceMinor: number;
  currency: string;
  featuredImage: string | null;
  hasPendingRevision: boolean;
  engineRef: {
    kind: 'HOTEL' | 'DINING' | 'SUNBED' | 'OFFERING' | 'PHOTOGRAPHER';
    codeOrSlug: string;
  };
  updatedAt: string;
}

export interface PortalHotelRoomDto {
  id: string;
  roomNumber: string;
  floor: string | null;
  status: HotelRoomStatus;
  isActive: boolean;
}

export interface PortalHotelRoomTypeDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  maxGuests: number;
  bedConfig: string;
  basePriceMinor: number;
  currency: string;
  isActive: boolean;
  rooms: PortalHotelRoomDto[];
}

export interface PortalSunbedItemDto {
  id: string;
  code: string;
  seq: number;
  hourlyPriceMinor: number;
  currency: string;
  status: SunbedStatus;
  note: string | null;
}

export interface PortalDiningTableDto {
  id: string;
  code: string;
  seats: number;
  isActive: boolean;
  note: string | null;
}

export interface PortalListingDetailDto extends PortalListingSummaryDto {
  description: string;
  latitude: number | null;
  longitude: number | null;
  attributes: Record<string, unknown>;
  cancellationPolicy: CancellationPolicyDto;
  galleryImages: string[];
  actorMemberRole: ProviderMemberRole | 'ADMIN';
  pendingRevision: ListingRevisionDto | null;
  offerings: Array<
    OfferingDto & {
      isActive: boolean;
      upcomingSlotCount: number;
    }
  >;
  hotelInventory?: {
    hotelId: string;
    slug: string;
    checkInTime: string;
    checkOutTime: string;
    isActive: boolean;
    roomTypes: PortalHotelRoomTypeDto[];
  };
  diningInventory?: {
    venueId: string;
    code: string;
    openHour: number;
    closeHour: number;
    reservationsEnabled: boolean;
    deliveryEnabled: boolean;
    reservationDepositMinor: number;
    isActive: boolean;
    tables: PortalDiningTableDto[];
  };
  sunbedInventory?: {
    beachPointId: string;
    code: string;
    openHour: number;
    closeHour: number;
    defaultHourlyPriceMinor: number;
    isActive: boolean;
    sunbeds: PortalSunbedItemDto[];
  };
}

export interface CreateProviderListingRequest {
  providerId?: string;
  destinationId: string;
  spotId?: string | null;
  type: ListingType;
  bookingMode: BookingMode;
  title: string;
  titleBn?: string | null;
  summary: string;
  description: string;
  fromPriceMinor: number;
  latitude?: number | null;
  longitude?: number | null;
  cancellationPolicy?: Partial<CancellationPolicyDto>;
  attributes?: Record<string, unknown>;
  imageUrl?: string | null;
  submitForReview?: boolean;
}

export interface UpdateProviderListingRequest {
  title?: string;
  titleBn?: string | null;
  summary?: string;
  description?: string;
  fromPriceMinor?: number;
  spotId?: string | null;
  cancellationPolicy?: Partial<CancellationPolicyDto>;
  attributes?: Record<string, unknown>;
}

export interface CreateOfferingRequest {
  name: string;
  nameBn?: string | null;
  description?: string | null;
  priceMinor: number;
  priceUnit: OfferingPriceUnit;
  durationMinutes?: number | null;
  capacity: number;
  minQty?: number;
  maxQty?: number;
  startTimes?: string[];
}

export interface UpdateOfferingRequest {
  name?: string;
  nameBn?: string | null;
  description?: string | null;
  priceMinor?: number;
  capacity?: number;
  isActive?: boolean;
}

export interface BlockOfferingSlotRequest {
  isBlocked: boolean;
}

export interface UpdateHotelRoomTypeRequest {
  name?: string;
  basePriceMinor?: number;
  maxGuests?: number;
  isActive?: boolean;
}

export interface UpdateHotelRoomStatusRequest {
  status: HotelRoomStatus;
  isActive?: boolean;
}

export interface UpdateDiningTableRequest {
  isActive: boolean;
  note?: string | null;
}

export interface ListingDecisionRequest {
  action: ListingDecisionAction;
  reason?: string;
}

export interface RevisionDecisionRequest {
  action: 'approve' | 'reject';
  reason?: string;
}

export interface ProviderSlotCalendarDto {
  listingId: string;
  listingTitle: string;
  date: string;
  offerings: Array<{
    id: string;
    name: string;
    capacity: number;
    slots: OfferingSlotDto[];
  }>;
}

/* -------------------------------------------------------------------------- */
/* Unified cross-engine bookings & provider dashboard                         */
/* -------------------------------------------------------------------------- */

export interface UnifiedPortalBookingDto {
  id: string;
  publicRef: string;
  engine: PortalBookingEngine;
  status: string;
  destinationSlug: string;
  destinationName: string;
  spotName: string | null;
  providerId: string | null;
  providerName: string;
  title: string;
  subtitle: string;
  tourist: {
    id: string;
    name: string;
    email: string | null;
  };
  dateKey: string;
  startsAt: string | null;
  endsAt: string | null;
  totalMinor: number;
  currency: string;
  paymentProvider: string;
  paymentMethod: PaymentMethod | null;
  canCheckIn: boolean;
  canCancel: boolean;
  canMarkNoShow: boolean;
  isDisputed: boolean;
  disputeReason: string | null;
  createdAt: string;
}

export interface PortalBookingsQuery {
  engine?: PortalBookingEngine;
  destination?: string;
  status?: string;
  date?: string;
  q?: string;
}

export interface ProviderDashboardDto {
  date: string;
  currency: string;
  paymentProvider: string;
  providers: Array<{
    id: string;
    publicId: string;
    name: string;
    status: ProviderStatus;
    reviewNote: string | null;
    memberRole: ProviderMemberRole | 'ADMIN';
    serviceTypes: ListingType[];
  }>;
  metrics: {
    arrivalsToday: number;
    openKitchenOrders: number;
    activeListings: number;
    pendingReviews: number;
    openQuoteRequests: number;
    recordedGrossTodayMinor: number;
  };
  todayArrivals: UnifiedPortalBookingDto[];
}

/* -------------------------------------------------------------------------- */
/* Admin users, scopes, settings & audit                                      */
/* -------------------------------------------------------------------------- */

export interface AdminUserDto {
  id: string;
  username: string;
  name: string;
  email: string | null;
  phone?: string | null;
  role: Role;
  isActive: boolean;
  createdAt: string;
  deskAssignments: Array<{
    id: string;
    destinationId: string;
    destinationSlug: string;
    destinationName: string;
  }>;
  providerMemberships: Array<{
    id: string;
    providerId: string;
    providerName: string;
    role: ProviderMemberRole;
    providerStatus: ProviderStatus;
  }>;
}

export interface UpdateUserRoleRequest {
  role: Role;
}

export interface UpdateUserStatusRequest {
  isActive: boolean;
}

export interface UpsertDeskAssignmentRequest {
  userId: string;
  destinationId: string;
}

export interface PlatformSettingDto {
  key: string;
  value: unknown;
  description: string | null;
  updatedByName: string | null;
  updatedAt: string;
}

export interface UpdatePlatformSettingsRequest {
  settings: Array<{
    key: string;
    value: number | string | boolean;
  }>;
}

export interface AuditEventQuery {
  entityType?: string;
  action?: string;
  actorId?: string;
  q?: string;
  cursor?: string;
  limit?: number;
}

export interface AuditEventPageDto {
  items: Array<AuditEventDto & { requestId: string | null }>;
  nextCursor: string | null;
}

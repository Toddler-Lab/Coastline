import {
  DESTINATION_ACCENTS,
  EMERGENCY_CONTACT_KINDS,
  HOTEL_ROOM_STATUSES,
  LISTING_DECISIONS,
  PORTAL_BOOKING_ENGINES,
  PROVIDER_DECISIONS,
  PROVIDER_MEMBER_ROLES,
  PROVIDER_STATUSES,
  ROLES,
  SPOT_ALERT_KINDS,
  SPOT_ALERT_SEVERITIES,
  SPOT_KINDS,
  SUNBED_STATUSES,
  type BookingMode,
  type DestinationAccent,
  type EmergencyContactKind,
  type HotelRoomStatus,
  type ListingDecisionAction,
  type ListingStatus,
  type ListingType,
  type OfferingPriceUnit,
  type PortalBookingEngine,
  type ProviderDecisionAction,
  type ProviderMemberRole,
  type ProviderStatus,
  type Role,
  type SpotAlertKind,
  type SpotAlertSeverity,
  type SpotKind,
  type SunbedStatus,
} from '@coastline/api-contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const LISTING_TYPES: ListingType[] = [
  'STAY',
  'DINING',
  'SUNBED',
  'RIDE',
  'BOAT',
  'TOUR',
  'ACTIVITY',
  'TICKET',
  'PHOTOGRAPHER',
  'GUIDE',
  'SHOPPING',
  'FACILITY',
];
const BOOKING_MODES: BookingMode[] = [
  'NIGHTS',
  'TIME_SLOT',
  'DEPARTURE',
  'ENTRY',
  'ORDER',
  'QUOTE',
  'INFO',
];
const LISTING_STATUSES: ListingStatus[] = [
  'DRAFT',
  'PENDING_REVIEW',
  'ACTIVE',
  'CHANGES_REQUESTED',
  'REJECTED',
  'SUSPENDED',
  'ARCHIVED',
];
const OFFERING_PRICE_UNITS: OfferingPriceUnit[] = [
  'PER_BOOKING',
  'PER_PERSON',
  'PER_SEAT',
  'PER_HOUR',
  'PER_PACKAGE',
  'PER_TICKET',
];

/* -------------------------------------------------------------------------- */
/* Places, Spots, Contacts & Alerts                                           */
/* -------------------------------------------------------------------------- */

export class DestinationContentInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  about?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bestTime?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  gettingThere?: string | null;
}

export class CreateDestinationDto {
  @IsString()
  @Matches(SLUG_PATTERN, { message: 'slug must be lowercase letters, digits and hyphens.' })
  @MaxLength(64)
  slug!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameBn?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  tagline!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsIn(DESTINATION_ACCENTS)
  accent?: DestinationAccent;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsOptional()
  @IsNumber()
  @Min(4)
  @Max(18)
  mapZoom?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => DestinationContentInputDto)
  content?: DestinationContentInputDto;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateDestinationDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameBn?: string | null;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsIn(DESTINATION_ACCENTS)
  accent?: DestinationAccent;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(4)
  @Max(18)
  mapZoom?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => DestinationContentInputDto)
  content?: DestinationContentInputDto;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class OpenHoursInputDto {
  @IsInt()
  @Min(0)
  @Max(23)
  open!: number;

  @IsInt()
  @Min(1)
  @Max(24)
  close!: number;
}

export class SpotContentInputDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(20)
  rules?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(20)
  tips?: string[];
}

export class CreateSpotDto {
  @IsString()
  @Matches(SLUG_PATTERN, { message: 'slug must be lowercase letters, digits and hyphens.' })
  @MaxLength(64)
  slug!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameBn?: string | null;

  @IsIn(SPOT_KINDS)
  kind!: SpotKind;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => OpenHoursInputDto)
  openHours?: OpenHoursInputDto | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  entryInfo?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => SpotContentInputDto)
  content?: SpotContentInputDto;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateSpotDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameBn?: string | null;

  @IsOptional()
  @IsIn(SPOT_KINDS)
  kind?: SpotKind;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => OpenHoursInputDto)
  openHours?: OpenHoursInputDto | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  entryInfo?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => SpotContentInputDto)
  content?: SpotContentInputDto;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ReorderSpotsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  spotIds!: string[];
}

export class UpsertEmergencyContactDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  label!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  labelBn?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  phone!: string;

  @IsIn(EMERGENCY_CONTACT_KINDS)
  kind!: EmergencyContactKind;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sortOrder?: number;
}

export class CreatePortalAlertDto {
  @IsUUID()
  destinationId!: string;

  @IsOptional()
  @IsUUID()
  spotId?: string | null;

  @IsIn(SPOT_ALERT_KINDS)
  kind!: SpotAlertKind;

  @IsIn(SPOT_ALERT_SEVERITIES)
  severity!: SpotAlertSeverity;

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  body?: string | null;

  @IsOptional()
  @IsString()
  startsAt?: string;

  @IsOptional()
  @IsString()
  endsAt?: string | null;
}

/* -------------------------------------------------------------------------- */
/* Providers & Onboarding                                                     */
/* -------------------------------------------------------------------------- */

export class ProviderApplicationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameBn?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  kindSummary?: string | null;

  @IsUUID()
  destinationId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  phone!: string;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  about?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  payoutMethodLabel?: string | null;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @IsIn(LISTING_TYPES, { each: true })
  serviceTypes!: ListingType[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsUUID('4', { each: true })
  documentMediaIds?: string[];
}

export class UpdateProviderProfileDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameBn?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  kindSummary?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  about?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  payoutMethodLabel?: string | null;
}

export class AdminProviderQueryDto {
  @IsOptional()
  @IsIn(PROVIDER_STATUSES)
  status?: ProviderStatus;

  @IsOptional()
  @IsString()
  destination?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class ProviderDecisionDto {
  @IsIn(PROVIDER_DECISIONS)
  action!: ProviderDecisionAction;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5000)
  commissionOverrideBps?: number | null;
}

export class UpsertProviderServiceTypeDto {
  @IsIn(LISTING_TYPES)
  listingType!: ListingType;

  @IsIn(PROVIDER_STATUSES)
  status!: ProviderStatus;
}

export class UpsertProviderMemberDto {
  @IsUUID()
  userId!: string;

  @IsIn(PROVIDER_MEMBER_ROLES)
  role!: ProviderMemberRole;
}

/* -------------------------------------------------------------------------- */
/* Unified Listings, Revisions & Engine Inventory                             */
/* -------------------------------------------------------------------------- */

export class CancellationPolicyInputDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  freeUntilHours?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  lateRefundPercent?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  noShowRefundPercent?: number;
}

export class CreateProviderListingDto {
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @IsUUID()
  destinationId!: string;

  @IsOptional()
  @IsUUID()
  spotId?: string | null;

  @IsIn(LISTING_TYPES)
  type!: ListingType;

  @IsIn(BOOKING_MODES)
  bookingMode!: BookingMode;

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  titleBn?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(320)
  summary!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  description!: string;

  @IsInt()
  @Min(0)
  @Max(100_000_000)
  fromPriceMinor!: number;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => CancellationPolicyInputDto)
  cancellationPolicy?: CancellationPolicyInputDto;

  @IsOptional()
  @IsObject()
  attributes?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  submitForReview?: boolean;
}

export class UpdateProviderListingDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  titleBn?: string | null;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(320)
  summary?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  fromPriceMinor?: number;

  @IsOptional()
  @IsUUID()
  spotId?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => CancellationPolicyInputDto)
  cancellationPolicy?: CancellationPolicyInputDto;

  @IsOptional()
  @IsObject()
  attributes?: Record<string, unknown>;
}

export class CreateOfferingDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameBn?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceMinor!: number;

  @IsIn(OFFERING_PRICE_UNITS)
  priceUnit!: OfferingPriceUnit;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(1440)
  durationMinutes?: number | null;

  @IsInt()
  @Min(1)
  @Max(500)
  capacity!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  minQty?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  maxQty?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  startTimes?: string[];
}

export class UpdateOfferingDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameBn?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceMinor?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  capacity?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class BlockOfferingSlotDto {
  @IsBoolean()
  isBlocked!: boolean;
}

export class UpdateHotelRoomTypeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(100_000_000)
  basePriceMinor?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxGuests?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateHotelRoomStatusDto {
  @IsIn(HOTEL_ROOM_STATUSES)
  status!: HotelRoomStatus;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateSunbedPortalDto {
  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  hourlyPriceMinor?: number;

  @IsOptional()
  @IsIn(SUNBED_STATUSES)
  status?: SunbedStatus;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}

export class UpdateBeachPointPortalDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(23)
  openHour?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  closeHour?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  defaultHourlyPriceMinor?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateDiningTableDto {
  @IsBoolean()
  isActive!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}

export class AdminListingQueryDto {
  @IsOptional()
  @IsIn(LISTING_STATUSES)
  status?: ListingStatus;

  @IsOptional()
  @IsIn(LISTING_TYPES)
  type?: ListingType;

  @IsOptional()
  @IsString()
  destination?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class ListingDecisionDto {
  @IsIn(LISTING_DECISIONS)
  action!: ListingDecisionAction;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class RevisionDecisionDto {
  @IsIn(['approve', 'reject'])
  action!: 'approve' | 'reject';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/* -------------------------------------------------------------------------- */
/* Unified Bookings, Users, Settings & Audit                                  */
/* -------------------------------------------------------------------------- */

export class PortalBookingsQueryDto {
  @IsOptional()
  @IsIn(PORTAL_BOOKING_ENGINES)
  engine?: PortalBookingEngine;

  @IsOptional()
  @IsString()
  destination?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class PortalCancelReasonDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class AdminUserQueryDto {
  @IsOptional()
  @IsIn(ROLES)
  role?: Role;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class UpdateUserRoleDto {
  @IsIn(ROLES)
  role!: Role;
}

export class UpdateUserStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class UpsertDeskAssignmentDto {
  @IsUUID()
  userId!: string;

  @IsUUID()
  destinationId!: string;
}

export class SettingEntryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  key!: string;

  @IsNotEmpty()
  value!: number | string | boolean;
}

export class UpdatePlatformSettingsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => SettingEntryDto)
  settings!: SettingEntryDto[];
}

export class AuditEventQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  entityType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  action?: string;

  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsUUID()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

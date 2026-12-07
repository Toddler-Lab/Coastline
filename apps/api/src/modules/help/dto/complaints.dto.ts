import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  COMPLAINT_BOOKING_REF_PATTERN,
  COMPLAINT_CATEGORIES,
  COMPLAINT_LIMITS as L,
  COMPLAINT_STATUS_FILTERS,
  type AssignComplaintRequest,
  type ComplaintCategory,
  type ComplaintNoteRequest,
  type ComplaintStaffQuery,
  type ComplaintStatusFilter,
  type CreateComplaintRequest,
  type EscalateComplaintRequest,
  type ReopenComplaintRequest,
  type ResolveComplaintRequest,
} from '@coastline/api-contracts';

const SLUG = /^[a-z0-9-]{2,80}$/;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateComplaintDto implements CreateComplaintRequest {
  @IsString()
  @Matches(SLUG)
  destination!: string;

  @IsOptional()
  @IsString()
  @Matches(SLUG)
  spot?: string;

  @IsEnum(COMPLAINT_CATEGORIES)
  category!: ComplaintCategory;

  @Transform(trim)
  @IsString()
  @MinLength(L.descriptionMin)
  @MaxLength(L.descriptionMax)
  description!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(COMPLAINT_BOOKING_REF_PATTERN)
  bookingRef?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(L.maxPhotos)
  @IsUUID('4', { each: true })
  mediaIds?: string[];
}

export class ReopenComplaintDto implements ReopenComplaintRequest {
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(L.noteMax)
  reason!: string;
}

export class ComplaintNoteDto implements ComplaintNoteRequest {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(L.noteMax)
  note!: string;

  @IsBoolean()
  visibleToTourist!: boolean;
}

export class EscalateComplaintDto implements EscalateComplaintRequest {
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(L.noteMax)
  reason!: string;
}

export class ResolveComplaintDto implements ResolveComplaintRequest {
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(L.noteMax)
  resolution!: string;
}

export class AssignComplaintDto implements AssignComplaintRequest {
  @IsUUID()
  assigneeId!: string;
}

export class ComplaintStaffQueryDto implements ComplaintStaffQuery {
  @IsOptional()
  @IsIn(COMPLAINT_STATUS_FILTERS)
  status?: ComplaintStatusFilter;

  @IsOptional()
  @IsString()
  @Matches(SLUG)
  destination?: string;

  @IsOptional()
  @IsEnum(COMPLAINT_CATEGORIES)
  category?: ComplaintCategory;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  q?: string;

  @IsOptional()
  @IsIn(['me', 'unassigned'])
  assigned?: 'me' | 'unassigned';
}

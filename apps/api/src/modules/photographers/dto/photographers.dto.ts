import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  CHECKOUT_PAYMENT_METHODS,
  PHOTOGRAPHER_BOOKING_MODES,
  PHOTO_PRICE_UNITS,
  type CheckoutPaymentMethod,
  type PhotographerBookingMode,
  type PhotoPriceUnit,
} from '@coastline/api-contracts';

export class PhotographerListQueryDto {
  @IsOptional()
  @IsString()
  destination?: string;

  @IsOptional()
  @IsString()
  style?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  maxBudgetMinor?: number;

  @IsOptional()
  @IsIn(['recommended', 'rating', 'response'])
  sort?: 'recommended' | 'rating' | 'response';

  @IsOptional()
  @IsString()
  q?: string;
}

export class DirectBookPhotographerDto {
  @IsString()
  packageId!: string;

  @IsString()
  shootDate!: string;

  @IsString()
  timeSlot!: string;

  @IsOptional()
  @IsIn(CHECKOUT_PAYMENT_METHODS)
  paymentMethod?: CheckoutPaymentMethod;
}

export class CreateQuoteRequestDto {
  @IsString()
  destinationSlug!: string;

  @IsOptional()
  @IsString()
  spotSlug?: string;

  @IsString()
  shootDate!: string;

  @IsString()
  timeWindow!: string;

  @IsString()
  partySize!: string;

  @IsString()
  style!: string;

  @IsInt()
  @Min(1)
  @Max(500)
  expectedCount!: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  budgetMinor?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  biddingWindowHours?: number;
}

export class SubmitBidDto {
  @IsOptional()
  @IsString()
  packageId?: string;

  @IsIn(PHOTO_PRICE_UNITS)
  priceUnit!: PhotoPriceUnit;

  @IsInt()
  @Min(100)
  unitPriceMinor!: number;

  @IsInt()
  @Min(1)
  @Max(500)
  includedCount!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  extraUnitPriceMinor?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  deliveryHours?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}

export class UpdateBidDto {
  @IsOptional()
  @IsIn(PHOTO_PRICE_UNITS)
  priceUnit?: PhotoPriceUnit;

  @IsOptional()
  @IsInt()
  @Min(100)
  unitPriceMinor?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  includedCount?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  extraUnitPriceMinor?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  deliveryHours?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}

export class CounterBidDto {
  @IsInt()
  @Min(100)
  proposedUnitPriceMinor!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}

export class AcceptBidDto {
  @IsOptional()
  @IsIn(CHECKOUT_PAYMENT_METHODS)
  paymentMethod?: CheckoutPaymentMethod;
}

export class PreviewItemInputDto {
  @IsString()
  imageUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  caption?: string;
}

export class DeliverJobDto {
  @IsInt()
  @Min(1)
  @Max(1000)
  deliveredCount!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  deliveryLink?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PreviewItemInputDto)
  previews?: PreviewItemInputDto[];
}

export class SelectJobPhotosDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  previewIds?: string[];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  selectedCount?: number;

  @IsOptional()
  @IsIn(CHECKOUT_PAYMENT_METHODS)
  paymentMethod?: CheckoutPaymentMethod;
}

export class DisputeJobDto {
  @IsString()
  @MaxLength(500)
  reason!: string;
}

export class ResolveDisputeDto {
  @IsInt()
  @Min(0)
  finalTotalMinor!: number;

  @IsString()
  @MaxLength(500)
  resolution!: string;
}

export class ReviewJobDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}

export class SendJobMessageDto {
  @IsString()
  @MaxLength(1000)
  body!: string;
}

export class UpdatePhotographerProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  specialty?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  styles?: string[];

  @IsOptional()
  @IsIn(PHOTOGRAPHER_BOOKING_MODES)
  bookingMode?: PhotographerBookingMode;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  responseMinutes?: number;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

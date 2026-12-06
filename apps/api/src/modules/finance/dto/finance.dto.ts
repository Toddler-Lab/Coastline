import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  LISTING_TYPES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PAYOUT_STATUSES,
  type AdminPaymentsQuery,
  type AdminRefundPaymentRequest,
  type CommissionRuleQuery,
  type CreateCommissionRuleRequest,
  type CreatePayoutRequest,
  type LedgerQuery,
  type ListingType,
  type MarkPayoutPaidRequest,
  type PaymentMethod,
  type PaymentStatus,
  type PayoutStatus,
  type PayoutsQuery,
  type ProviderEarningsQuery,
} from '@coastline/api-contracts';

export class CreateCommissionRuleDto implements CreateCommissionRuleRequest {
  @IsIn(LISTING_TYPES)
  listingType!: ListingType;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  providerId?: string | null;

  @IsInt()
  @Min(0)
  @Max(10_000)
  rateBps!: number;

  @IsOptional()
  @IsDateString({ strict: true })
  effectiveFrom?: string;
}

export class CommissionRuleQueryDto implements CommissionRuleQuery {
  @IsOptional()
  @IsIn(LISTING_TYPES)
  listingType?: ListingType;

  @IsOptional()
  @IsUUID()
  providerId?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeClosed?: boolean;
}

export class LedgerQueryDto implements LedgerQuery {
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @IsOptional()
  @IsUUID()
  sourceId?: string;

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

export class AdminPaymentsQueryDto implements AdminPaymentsQuery {
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @IsOptional()
  @IsIn(PAYMENT_STATUSES)
  status?: PaymentStatus;

  @IsOptional()
  @IsIn(['CHARGE', 'REFUND'])
  type?: 'CHARGE' | 'REFUND';

  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  method?: PaymentMethod;

  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;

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

export class AdminRefundPaymentDto implements AdminRefundPaymentRequest {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amountMinor?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class FinanceDateRangeQueryDto {
  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;
}

export class CreatePayoutDto implements CreatePayoutRequest {
  @IsUUID()
  providerId!: string;

  @IsDateString({ strict: true })
  periodStart!: string;

  @IsDateString({ strict: true })
  periodEnd!: string;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  methodLabel?: string;
}

export class MarkPayoutPaidDto implements MarkPayoutPaidRequest {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  reference!: string;
}

export class PayoutsQueryDto implements PayoutsQuery {
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @IsOptional()
  @IsIn(PAYOUT_STATUSES)
  status?: PayoutStatus;
}

export class ProviderEarningsQueryDto implements ProviderEarningsQuery {
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  to?: string;
}

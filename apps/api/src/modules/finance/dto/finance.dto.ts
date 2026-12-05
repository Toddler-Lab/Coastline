import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  LISTING_TYPES,
  type CommissionRuleQuery,
  type CreateCommissionRuleRequest,
  type LedgerQuery,
  type ListingType,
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

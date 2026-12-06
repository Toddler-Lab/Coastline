import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  REVIEW_BOOKING_REF_PATTERN,
  REVIEW_LIMITS as L,
  REVIEW_STATUSES,
  type CreateReviewRequest,
  type HideReviewRequest,
  type ReplyReviewRequest,
  type RestoreReviewRequest,
  type ReviewListQuery,
  type ReviewStatus,
} from '@coastline/api-contracts';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** The client sends only the reference, rating and text; listing and provider come from the booking. */
export class CreateReviewDto implements CreateReviewRequest {
  @Transform(trim)
  @IsString()
  @Matches(REVIEW_BOOKING_REF_PATTERN)
  bookingRef!: string;

  @IsInt()
  @Min(L.ratingMin)
  @Max(L.ratingMax)
  rating!: number;

  /** Optional: a rating alone is a valid review. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(L.bodyMin)
  @MaxLength(L.bodyMax)
  body?: string;
}

export class ReplyReviewDto implements ReplyReviewRequest {
  @Transform(trim)
  @IsString()
  @MinLength(L.replyMin)
  @MaxLength(L.replyMax)
  reply!: string;
}

export class HideReviewDto implements HideReviewRequest, RestoreReviewRequest {
  @Transform(trim)
  @IsString()
  @MinLength(L.hideReasonMin)
  @MaxLength(L.hideReasonMax)
  reason!: string;
}

export class ReviewListQueryDto implements ReviewListQuery {
  @IsOptional()
  @IsIn(REVIEW_STATUSES)
  status?: ReviewStatus;
}

export class ListingReviewsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(L.pageSizeMax)
  limit?: number;
}

import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  AdminReviewDto,
  ListingReviewsPageDto,
  OwnReviewDto,
  ProviderReviewDto,
  ProviderReviewsDto,
  ProviderReviewsPageDto,
  ReviewEligibilityDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous, Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import {
  CreateReviewDto,
  HideReviewDto,
  ListingReviewsQueryDto,
  ReplyReviewDto,
  ReviewListQueryDto,
} from './dto/reviews.dto';
import { ReviewsService } from './reviews.service';

/** Public: published reviews of a listing, newest first, cursor-paginated. */
@ApiTags('reviews')
@Controller('listings')
export class ListingReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @AllowAnonymous()
  @Get(':publicId/reviews')
  async list(
    @Param('publicId') publicId: string,
    @Query() query: ListingReviewsQueryDto,
  ): Promise<{ data: ListingReviewsPageDto }> {
    return { data: await this.service.listingReviews(publicId, query) };
  }
}

/** Public: published reviews of a provider across every booking type. */
@ApiTags('reviews')
@Controller('providers')
export class ProviderPublicReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @AllowAnonymous()
  @Get(':publicId/reviews')
  async list(
    @Param('publicId') publicId: string,
    @Query() query: ListingReviewsQueryDto,
  ): Promise<{ data: ProviderReviewsPageDto }> {
    return { data: await this.service.providerReviews(publicId, query) };
  }
}

/** Tourists review their own completed bookings (workflows.md section 9). */
@ApiTags('reviews')
@Controller('reviews')
@Roles('TOURIST')
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Post()
  @Idempotent()
  async create(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateReviewDto,
  ): Promise<{ data: OwnReviewDto }> {
    return { data: await this.service.create(actor, dto) };
  }

  @Get('bookings/:ref')
  async eligibility(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: ReviewEligibilityDto }> {
    return { data: await this.service.eligibility(actor, ref) };
  }
}

/** Provider members see reviews of their providers and reply once each. */
@ApiTags('provider')
@Controller('provider/reviews')
@Roles('PROVIDER')
export class ProviderReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Get()
  async list(
    @CurrentActor() actor: Actor,
    @Query() query: ReviewListQueryDto,
  ): Promise<{ data: ProviderReviewsDto }> {
    return { data: await this.service.providerList(actor, query.status) };
  }

  @Post(':id/reply')
  async reply(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: ReplyReviewDto,
  ): Promise<{ data: ProviderReviewDto }> {
    return { data: await this.service.reply(actor, id, dto.reply) };
  }
}

/** Operator moderation: hide with a reason; never delete. */
@ApiTags('admin')
@Controller('admin/reviews')
@Roles('ADMIN')
export class AdminReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Get()
  async list(@Query() query: ReviewListQueryDto): Promise<{ data: AdminReviewDto[] }> {
    return { data: await this.service.adminList(query.status) };
  }

  @Post(':id/hide')
  async hide(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: HideReviewDto,
  ): Promise<{ data: AdminReviewDto }> {
    return { data: await this.service.hide(actor, id, dto.reason) };
  }

  /** Restores a hidden review, e.g. after an appeal; audited with a reason. */
  @Post(':id/restore')
  async restore(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: HideReviewDto,
  ): Promise<{ data: AdminReviewDto }> {
    return { data: await this.service.restore(actor, id, dto.reason) };
  }
}

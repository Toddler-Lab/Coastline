import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  ListingDetailDto,
  ListingSortOption,
  ListingSummaryDto,
  ListingType,
} from '@coastline/api-contracts';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { ListingsService } from './listings.service';

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @AllowAnonymous()
  @Get()
  async list(
    @Query('destination') destination?: string,
    @Query('spot') spot?: string,
    @Query('type') type?: ListingType,
    @Query('q') q?: string,
    @Query('priceMin') priceMin?: string,
    @Query('priceMax') priceMax?: string,
    @Query('rating') rating?: string,
    @Query('sort') sort?: ListingSortOption,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ): Promise<{ data: ListingSummaryDto[] }> {
    const parseNum = (v: string | undefined): number | undefined => {
      if (!v) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };
    return {
      data: await this.listings.listPublic({
        destination,
        spot,
        type,
        q,
        priceMin: parseNum(priceMin),
        priceMax: parseNum(priceMax),
        rating: parseNum(rating),
        sort,
        cursor,
        limit: parseNum(limit),
      }),
    };
  }

  @AllowAnonymous()
  @Get(':slugOrId')
  async detail(@Param('slugOrId') slugOrId: string): Promise<{ data: ListingDetailDto }> {
    return { data: await this.listings.findPublicDetail(slugOrId) };
  }
}

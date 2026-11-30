import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ListingDetailDto, ListingSummaryDto, ListingType } from '@coastline/api-contracts';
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
  ): Promise<{ data: ListingSummaryDto[] }> {
    return {
      data: await this.listings.listPublic({ destination, spot, type, q }),
    };
  }

  @AllowAnonymous()
  @Get(':slugOrId')
  async detail(@Param('slugOrId') slugOrId: string): Promise<{ data: ListingDetailDto }> {
    return { data: await this.listings.findPublicDetail(slugOrId) };
  }
}

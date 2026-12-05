import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { HotelDetailDto, HotelSummaryDto } from '@coastline/api-contracts';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { HotelQueryDto } from './dto/hotel-query.dto';
import { HotelsService } from './hotels.service';

@ApiTags('hotels')
@Controller('hotels')
export class HotelsController {
  constructor(private readonly hotelsService: HotelsService) {}

  @Get()
  @AllowAnonymous()
  async list(@Query() query: HotelQueryDto): Promise<{ data: HotelSummaryDto[] }> {
    const hotels = await this.hotelsService.listHotels(query);
    return { data: hotels };
  }

  @Get(':slug')
  @AllowAnonymous()
  async detail(
    @Param('slug') slug: string,
    @Query('checkInDate') checkInDate?: string,
    @Query('checkOutDate') checkOutDate?: string,
  ): Promise<{ data: HotelDetailDto }> {
    const hotel = await this.hotelsService.getHotelBySlug(slug, checkInDate, checkOutDate);
    return { data: hotel };
  }
}

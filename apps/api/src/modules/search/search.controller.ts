import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  ApiEnvelope,
  ListingType,
  NearbyItemDto,
  SearchResponseDto,
} from '@coastline/api-contracts';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { validation } from '../../common/errors/api-errors';
import { SearchService } from './search.service';

@ApiTags('search')
@Controller()
@AllowAnonymous()
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('search')
  async search(
    @Query('q') q?: string,
    @Query('destination') destination?: string,
    @Query('type') type?: ListingType,
  ): Promise<ApiEnvelope<SearchResponseDto>> {
    return { data: await this.searchService.search(q, destination, type) };
  }

  @Get('nearby')
  async nearby(
    @Query('lat') latRaw?: string,
    @Query('lng') lngRaw?: string,
    @Query('type') type?: ListingType,
    @Query('radius') radiusRaw?: string,
  ): Promise<ApiEnvelope<NearbyItemDto[]>> {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw validation('lat and lng query parameters are required.');
    }
    const radius = radiusRaw ? Number(radiusRaw) : 5000;
    return {
      data: await this.searchService.nearby(
        lat,
        lng,
        type,
        Number.isFinite(radius) ? radius : 5000,
      ),
    };
  }
}

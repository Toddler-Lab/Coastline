import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ApiEnvelope, ProviderPublicProfileDto } from '@coastline/api-contracts';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { ListingsService } from './listings.service';

@ApiTags('providers')
@Controller('providers')
export class ProvidersController {
  constructor(private readonly listings: ListingsService) {}

  @AllowAnonymous()
  @Get(':publicId')
  async detail(
    @Param('publicId') publicId: string,
  ): Promise<ApiEnvelope<ProviderPublicProfileDto>> {
    return { data: await this.listings.findPublicProvider(publicId) };
  }
}

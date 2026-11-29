import { Body, Controller, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PhotoJobDto } from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { ResolveDisputeDto } from './dto/photographers.dto';
import { PhotographersService } from './photographers.service';

@ApiTags('admin-photographers')
@Controller('admin')
@Roles('ADMIN')
export class AdminPhotographersController {
  constructor(private readonly service: PhotographersService) {}

  @Post('jobs/:ref/resolve-dispute')
  async resolveDispute(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: ResolveDisputeDto,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.resolveDispute(actor, ref, dto) };
  }

  @Post('photographers/sweep-timeouts')
  async sweepTimeouts(): Promise<{
    data: { expiredRequests: number; autoSettledJobs: number };
  }> {
    return { data: await this.service.sweepTimeouts() };
  }
}

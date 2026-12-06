import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PayoutDto, ProviderEarningsDto } from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { PayoutsQueryDto, ProviderEarningsQueryDto } from './dto/finance.dto';
import { FinanceService } from './finance.service';

@ApiTags('provider-finance')
@Controller('provider')
@Roles('PROVIDER', 'ADMIN')
export class ProviderFinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('earnings')
  async earnings(
    @CurrentActor() actor: Actor,
    @Query() query: ProviderEarningsQueryDto,
  ): Promise<{ data: ProviderEarningsDto }> {
    return { data: await this.finance.providerEarnings(actor, query) };
  }

  @Get('payouts')
  async payouts(
    @CurrentActor() actor: Actor,
    @Query() query: PayoutsQueryDto,
  ): Promise<{ data: PayoutDto[] }> {
    return { data: await this.finance.providerPayouts(actor, query) };
  }
}

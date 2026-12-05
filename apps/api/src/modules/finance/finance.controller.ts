import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { CommissionRuleDto, LedgerBalanceDto, LedgerPageDto } from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { CommissionRuleQueryDto, CreateCommissionRuleDto, LedgerQueryDto } from './dto/finance.dto';
import { FinanceService } from './finance.service';

@ApiTags('admin-finance')
@Controller('admin')
@Roles('ADMIN')
export class AdminFinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('commission-rules')
  async listRules(@Query() query: CommissionRuleQueryDto): Promise<{ data: CommissionRuleDto[] }> {
    return { data: await this.finance.listCommissionRules(query) };
  }

  @Post('commission-rules')
  async createRule(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateCommissionRuleDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: CommissionRuleDto }> {
    return { data: await this.finance.createCommissionRule(actor, dto, requestId) };
  }

  @Get('ledger')
  async ledger(@Query() query: LedgerQueryDto): Promise<{ data: LedgerPageDto }> {
    return { data: await this.finance.listLedger(query) };
  }

  @Get('ledger/balances')
  async balances(): Promise<{ data: LedgerBalanceDto[] }> {
    return { data: await this.finance.ledgerBalances() };
  }
}

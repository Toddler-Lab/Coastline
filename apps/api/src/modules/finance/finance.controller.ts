import { Body, Controller, Get, Headers, Param, Post, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type {
  AdminPaymentDto,
  AdminPaymentsPageDto,
  CommissionRuleDto,
  FinanceSummaryDto,
  LedgerBalanceDto,
  LedgerPageDto,
  PayoutDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import {
  AdminPaymentsQueryDto,
  AdminRefundPaymentDto,
  CommissionRuleQueryDto,
  CreateCommissionRuleDto,
  CreatePayoutDto,
  FinanceDateRangeQueryDto,
  LedgerQueryDto,
  MarkPayoutPaidDto,
  PayoutsQueryDto,
} from './dto/finance.dto';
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

  @Get('payments')
  async listPayments(
    @Query() query: AdminPaymentsQueryDto,
  ): Promise<{ data: AdminPaymentsPageDto }> {
    return { data: await this.finance.listPayments(query) };
  }

  @Post('payments/:id/refund')
  @Idempotent()
  async refundPayment(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: AdminRefundPaymentDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminPaymentDto }> {
    return { data: await this.finance.refundPayment(actor, id, dto, requestId) };
  }

  @Get('finance/summary')
  async financeSummary(
    @Query() query: FinanceDateRangeQueryDto,
  ): Promise<{ data: FinanceSummaryDto[] }> {
    return { data: await this.finance.financeSummary(query) };
  }

  @Get('reports/export.csv')
  async exportCsv(@Query() query: FinanceDateRangeQueryDto, @Res() res: Response): Promise<void> {
    const csv = await this.finance.exportCsv(query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="coastline-finance-report.csv"');
    res.send(csv);
  }

  @Get('payouts')
  async listPayouts(@Query() query: PayoutsQueryDto): Promise<{ data: PayoutDto[] }> {
    return { data: await this.finance.listPayouts(query) };
  }

  @Post('payouts')
  @Idempotent()
  async createPayout(
    @CurrentActor() actor: Actor,
    @Body() dto: CreatePayoutDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PayoutDto }> {
    return { data: await this.finance.createPayoutDraft(actor, dto, requestId) };
  }

  @Post('payouts/:id/approve')
  async approvePayout(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PayoutDto }> {
    return { data: await this.finance.approvePayout(actor, id, requestId) };
  }

  @Post('payouts/:id/mark-paid')
  async markPayoutPaid(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: MarkPayoutPaidDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PayoutDto }> {
    return { data: await this.finance.markPayoutPaid(actor, id, dto, requestId) };
  }
}

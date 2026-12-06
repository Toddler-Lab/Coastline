import { Module } from '@nestjs/common';
import { IdempotencyModule } from '../../common/idempotency/idempotency.module';
import { AuditModule } from '../audit/audit.module';
import { PaymentsModule } from '../payments/payments.module';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { AdminFinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

/** Commission rules, ledger, payments, and payouts (WP-10 / WP-19). */
@Module({
  imports: [AuditModule, PaymentsModule, IdempotencyModule, WorkspacesModule],
  controllers: [AdminFinanceController],
  providers: [FinanceService],
})
export class FinanceModule {}

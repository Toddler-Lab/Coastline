import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AdminFinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

/** Commission rules and the ledger for admins (WP-10); payouts join in WP-19. */
@Module({
  imports: [AuditModule],
  controllers: [AdminFinanceController],
  providers: [FinanceService],
})
export class FinanceModule {}

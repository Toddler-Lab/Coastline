import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PaymentsModule } from '../payments/payments.module';
import { ProviderRidesController } from './provider-rides.controller';
import { RidesController } from './rides.controller';
import { RidesService } from './rides.service';

@Module({
  imports: [PaymentsModule, AuditModule],
  controllers: [RidesController, ProviderRidesController],
  providers: [RidesService],
  exports: [RidesService],
})
export class RidesModule {}

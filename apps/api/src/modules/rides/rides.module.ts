import { RideExpiryJob } from './ride-expiry.job';
import { RidePackagesService } from './ride-packages.service';
import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PaymentsModule } from '../payments/payments.module';
import { ProviderRidesController } from './provider-rides.controller';
import { RidesController } from './rides.controller';
import { RidesService } from './rides.service';

@Module({
  imports: [PaymentsModule, AuditModule],
  controllers: [RidesController, ProviderRidesController],
  providers: [RidesService, RidePackagesService, RideExpiryJob],
  exports: [RidesService],
})
export class RidesModule {}

import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PaymentsModule } from '../payments/payments.module';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { ReviewsModule } from '../reviews/reviews.module';
import { AdminPhotographersController } from './admin-photographers.controller';
import { PhotographersController } from './photographers.controller';
import { PhotographersService } from './photographers.service';
import { ProviderPhotographersController } from './provider-photographers.controller';

@Module({
  imports: [PaymentsModule, AuditModule, WorkspacesModule, ReviewsModule],
  controllers: [
    PhotographersController,
    ProviderPhotographersController,
    AdminPhotographersController,
  ],
  providers: [PhotographersService],
  exports: [PhotographersService],
})
export class PhotographersModule {}

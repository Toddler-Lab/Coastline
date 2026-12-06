import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { PaymentsModule } from '../payments/payments.module';
import { OfferingSlotGeneratorJob } from './offering-slot-generator.job';
import { OfferingSlotGeneratorService } from './offering-slot-generator.service';
import { OfferingsController } from './offerings.controller';
import { OfferingsService } from './offerings.service';

@Module({
  imports: [PaymentsModule, BookingsModule],
  controllers: [OfferingsController],
  providers: [OfferingsService, OfferingSlotGeneratorService, OfferingSlotGeneratorJob],
  exports: [OfferingsService, OfferingSlotGeneratorService],
})
export class OfferingsModule {}

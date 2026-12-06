import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { BookingsModule } from '../bookings/bookings.module';
import { DiningDeliveryModule } from '../dining/delivery/dining-delivery.module';
import { DiningReservationsModule } from '../dining/reservations/dining-reservations.module';
import { HotelsModule } from '../hotels/hotels.module';
import { MessagingModule } from '../messaging/messaging.module';
import { OfferingsModule } from '../offerings/offerings.module';
import { PaymentsModule } from '../payments/payments.module';
import { CheckoutExpiryJob } from './checkout-expiry.job';
import { CheckoutSessionService } from './checkout-session.service';
import { CheckoutController, SandboxGatewayController } from './checkout.controller';
import { CheckoutService } from './checkout.service';

@Module({
  imports: [
    AuditModule,
    BookingsModule,
    HotelsModule,
    DiningReservationsModule,
    DiningDeliveryModule,
    OfferingsModule,
    PaymentsModule,
    MessagingModule,
  ],
  controllers: [CheckoutController, SandboxGatewayController],
  providers: [CheckoutService, CheckoutSessionService, CheckoutExpiryJob],
  exports: [CheckoutSessionService],
})
export class CheckoutModule {}

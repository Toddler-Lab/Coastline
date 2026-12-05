import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { BookingsModule } from '../bookings/bookings.module';
import { HotelsModule } from '../hotels/hotels.module';
import { PaymentsModule } from '../payments/payments.module';
import { CheckoutExpiryJob } from './checkout-expiry.job';
import { CheckoutSessionService } from './checkout-session.service';
import { CheckoutController, SandboxGatewayController } from './checkout.controller';
import { CheckoutService } from './checkout.service';

@Module({
  imports: [AuditModule, BookingsModule, HotelsModule, PaymentsModule],
  controllers: [CheckoutController, SandboxGatewayController],
  providers: [CheckoutService, CheckoutSessionService, CheckoutExpiryJob],
  exports: [CheckoutSessionService],
})
export class CheckoutModule {}

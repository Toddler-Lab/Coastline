import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { PaymentMethodDto } from '@coastline/api-contracts';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { paymentMethodOptions } from './payment-methods';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  /** Methods checkout may offer, so clients never hard-code them. */
  @Get('methods')
  @AllowAnonymous()
  methods(): { data: PaymentMethodDto[] } {
    return { data: paymentMethodOptions() };
  }
}

import { Body, Controller, Get, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CHECKOUT_KINDS,
  PAYMENT_METHODS,
  type ApiEnvelope,
  type CheckoutDto,
  type CheckoutKind,
  type CheckoutQuoteDto,
  type PaymentMethod,
} from '@coastline/api-contracts';
import { IsIn, IsObject, IsString, Matches, MaxLength } from 'class-validator';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import { CheckoutSessionService } from './checkout-session.service';
import { CheckoutService, type QuoteKind } from './checkout.service';

class CheckoutQuoteBody {
  @IsIn(['sunbed', 'stay', 'table', 'food', 'activity'])
  kind!: QuoteKind;

  /** Validated against the engine's create DTO by the service. */
  @IsObject()
  request!: Record<string, unknown>;
}

class CreateCheckoutBody {
  @IsIn(CHECKOUT_KINDS)
  kind!: CheckoutKind;

  /** The engine's create request without `paymentMethod`; validated by the service. */
  @IsObject()
  request!: Record<string, unknown>;
}

class PayCheckoutBody {
  @IsIn(PAYMENT_METHODS)
  method!: PaymentMethod;
}

class RefParam {
  @IsString()
  @MaxLength(40)
  @Matches(/^[A-Z0-9-]+$/)
  ref!: string;
}

@ApiTags('checkout')
@Controller('checkout')
@Roles('TOURIST')
export class CheckoutController {
  constructor(
    private readonly checkout: CheckoutService,
    private readonly sessions: CheckoutSessionService,
  ) {}

  /** The server price of a booking; nothing is booked or charged. */
  @Post('quote')
  @HttpCode(200)
  async quote(@Body() body: CheckoutQuoteBody): Promise<ApiEnvelope<CheckoutQuoteDto>> {
    return { data: await this.checkout.quote(body.kind, body.request) };
  }

  /** Holds the booking for 10 minutes, priced by the server; nothing is charged. */
  @Post()
  @Idempotent()
  async create(
    @CurrentActor() actor: Actor,
    @Body() body: CreateCheckoutBody,
    @Headers('x-request-id') requestId?: string,
  ): Promise<ApiEnvelope<CheckoutDto>> {
    return { data: await this.sessions.create(actor, body.kind, body.request, requestId) };
  }

  @Get(':ref')
  async get(
    @CurrentActor() actor: Actor,
    @Param() params: RefParam,
  ): Promise<ApiEnvelope<CheckoutDto>> {
    return { data: await this.sessions.get(actor, params.ref) };
  }

  /** Opens the charge on the gateway; the response names the gateway step. */
  @Post(':ref/pay')
  @HttpCode(200)
  @Idempotent()
  async pay(
    @CurrentActor() actor: Actor,
    @Param() params: RefParam,
    @Body() body: PayCheckoutBody,
  ): Promise<ApiEnvelope<CheckoutDto>> {
    return { data: await this.sessions.pay(actor, params.ref, body.method) };
  }
}

class ExternalRefParam {
  @IsString()
  @MaxLength(80)
  @Matches(/^SBX-[A-Z0-9-]+$/)
  externalRef!: string;
}

/**
 * The sandbox gateway's Approve / Decline buttons. Answers 404 unless the
 * sandbox adapter is in use; a live gateway reports results its own way.
 */
@ApiTags('payments')
@Controller('payments/sandbox')
@Roles('TOURIST')
export class SandboxGatewayController {
  constructor(private readonly sessions: CheckoutSessionService) {}

  @Post(':externalRef/approve')
  @HttpCode(200)
  async approve(
    @CurrentActor() actor: Actor,
    @Param() params: ExternalRefParam,
  ): Promise<ApiEnvelope<CheckoutDto>> {
    return { data: await this.sessions.sandboxResult(actor, params.externalRef, 'approve') };
  }

  @Post(':externalRef/decline')
  @HttpCode(200)
  async decline(
    @CurrentActor() actor: Actor,
    @Param() params: ExternalRefParam,
  ): Promise<ApiEnvelope<CheckoutDto>> {
    return { data: await this.sessions.sandboxResult(actor, params.externalRef, 'decline') };
  }
}

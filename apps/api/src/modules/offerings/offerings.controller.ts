import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { OfferingBookingDto, OfferingSlotDto } from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous, Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import {
  CancelOfferingBookingDto,
  CreateOfferingBookingDto,
} from './dto/create-offering-booking.dto';
import { OfferingsService } from './offerings.service';

@ApiTags('offerings')
@Controller()
export class OfferingsController {
  constructor(private readonly offerings: OfferingsService) {}

  @AllowAnonymous()
  @Get('listings/:slugOrId/availability')
  async availability(
    @Param('slugOrId') slugOrId: string,
    @Query('date') date: string,
    @Query('offeringId') offeringId?: string,
  ): Promise<{ data: OfferingSlotDto[] }> {
    return {
      data: await this.offerings.getAvailability(slugOrId, date, offeringId),
    };
  }

  @Post('bookings')
  @Roles('TOURIST')
  @Idempotent()
  async createBooking(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateOfferingBookingDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: OfferingBookingDto }> {
    return { data: await this.offerings.createBooking(actor.id, dto, undefined, requestId) };
  }

  @Post('bookings/:publicRef/cancel')
  @Roles('TOURIST')
  async cancelBooking(
    @CurrentActor() actor: Actor,
    @Param('publicRef') publicRef: string,
    @Body() dto: CancelOfferingBookingDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: OfferingBookingDto }> {
    return { data: await this.offerings.cancelBooking(actor.id, publicRef, dto, requestId) };
  }

  @Get('bookings/me')
  @Roles('TOURIST')
  async myBookings(@CurrentActor() actor: Actor): Promise<{ data: OfferingBookingDto[] }> {
    return { data: await this.offerings.findMyBookings(actor.id) };
  }

  @Get('bookings/:publicRef')
  @Roles('TOURIST')
  async getBooking(
    @CurrentActor() actor: Actor,
    @Param('publicRef') publicRef: string,
  ): Promise<{ data: OfferingBookingDto }> {
    return { data: await this.offerings.findByRef(actor.id, publicRef) };
  }
}

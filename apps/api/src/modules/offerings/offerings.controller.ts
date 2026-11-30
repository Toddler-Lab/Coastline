import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { OfferingBookingDto, OfferingSlotDto } from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import {
  CancelOfferingBookingDto,
  CreateOfferingBookingDto,
  PayOfferingBookingDto,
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
  async createBooking(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateOfferingBookingDto,
  ): Promise<{ data: OfferingBookingDto }> {
    return { data: await this.offerings.createBooking(actor.id, dto) };
  }

  @Post('bookings/:publicRef/pay')
  async payBooking(
    @CurrentActor() actor: Actor,
    @Param('publicRef') publicRef: string,
    @Body() dto: PayOfferingBookingDto,
  ): Promise<{ data: OfferingBookingDto }> {
    return { data: await this.offerings.payBooking(actor.id, publicRef, dto) };
  }

  @Post('bookings/:publicRef/cancel')
  async cancelBooking(
    @CurrentActor() actor: Actor,
    @Param('publicRef') publicRef: string,
    @Body() dto: CancelOfferingBookingDto,
  ): Promise<{ data: OfferingBookingDto }> {
    return { data: await this.offerings.cancelBooking(actor.id, publicRef, dto) };
  }

  @Get('bookings/me')
  async myBookings(@CurrentActor() actor: Actor): Promise<{ data: OfferingBookingDto[] }> {
    return { data: await this.offerings.findMyBookings(actor.id) };
  }

  @Get('bookings/:publicRef')
  async getBooking(
    @CurrentActor() actor: Actor,
    @Param('publicRef') publicRef: string,
  ): Promise<{ data: OfferingBookingDto }> {
    return { data: await this.offerings.findByRef(actor.id, publicRef) };
  }
}

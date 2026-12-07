import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  AdminPlatformOverviewDto,
  PortalBookingEngine,
  UnifiedPortalBookingDto,
} from '@coastline/api-contracts';
import { PORTAL_BOOKING_ENGINES } from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { unprocessable } from '../../common/errors/api-errors';
import { PortalBookingsQueryDto, PortalCancelReasonDto } from './dto/portals.dto';
import { PortalBookingsService } from './portal-bookings.service';

function parseEngine(raw: string): PortalBookingEngine {
  const upper = raw.toUpperCase() as PortalBookingEngine;
  if (!(PORTAL_BOOKING_ENGINES as readonly string[]).includes(upper)) {
    throw unprocessable(`Unknown booking engine "${raw}".`);
  }
  return upper;
}

@ApiTags('admin-bookings')
@Controller('admin')
@Roles('ADMIN')
export class AdminBookingsController {
  constructor(private readonly service: PortalBookingsService) {}

  @Get('platform-overview')
  async platformOverview(
    @Query('date') date?: string,
  ): Promise<{ data: AdminPlatformOverviewDto }> {
    return { data: await this.service.getAdminPlatformOverview(date) };
  }

  @Get('bookings')
  async listBookings(
    @CurrentActor() actor: Actor,
    @Query() query: PortalBookingsQueryDto,
  ): Promise<{ data: UnifiedPortalBookingDto[] }> {
    return { data: await this.service.listUnifiedBookings(actor, 'admin', query) };
  }

  @Post('bookings/:engine/:ref/check-in')
  async checkIn(
    @CurrentActor() actor: Actor,
    @Param('engine') engine: string,
    @Param('ref') ref: string,
    @Headers('x-request-id') requestId?: string,
  ) {
    return {
      data: await this.service.checkInBooking(actor, 'admin', parseEngine(engine), ref, requestId),
    };
  }

  @Post('bookings/:engine/:ref/cancel')
  async cancel(
    @CurrentActor() actor: Actor,
    @Param('engine') engine: string,
    @Param('ref') ref: string,
    @Body() dto: PortalCancelReasonDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    return {
      data: await this.service.cancelBooking(
        actor,
        'admin',
        parseEngine(engine),
        ref,
        dto.reason,
        requestId,
      ),
    };
  }
}

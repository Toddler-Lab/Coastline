import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  AdminDestinationDetailDto,
  AdminOrderListDto,
  DeskLookupDto,
  PortalAlertDto,
  UnifiedPortalBookingDto,
} from '@coastline/api-contracts';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AdminOrderQueryDto } from '../bookings/dto/admin-order-query.dto';
import { OrdersService } from '../bookings/orders.service';
import { TicketService } from '../bookings/ticket.service';
import { ReservationsService } from '../dining/reservations/reservations.service';
import { AdminPlacesService } from './admin-places.service';
import { CreatePortalAlertDto, PortalBookingsQueryDto } from './dto/portals.dto';
import { PortalBookingsService } from './portal-bookings.service';
import { WorkspaceScopeService } from './workspace-scope.service';

class DeskLookupBody {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  query!: string;
}

const ORDER_REF = /^(BK|HTL|SEED|HOTEL)-[A-Z0-9-]{3,40}$/i;
const RESERVATION_REF = /^RS-[A-Z0-9-]{4,40}$/i;
const OFFERING_REF = /^ACT-[A-Z0-9-]{4,40}$/i;
const PHOTO_JOB_REF = /^(PJOB|PJ|PH)-[A-Z0-9-]{4,40}$/i;

/**
 * Spot desk (`/desk`, api.md section 6): find a booking by ticket or
 * reference across sunbeds, stays, tables, activities and photo jobs; check
 * guests in; view unified arrivals; and manage spot alerts inside assigned
 * destinations only. Anything outside scope answers 404.
 */
@ApiTags('desk')
@Controller('desk')
@Roles('DESK', 'ADMIN')
export class DeskController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: WorkspaceScopeService,
    private readonly orders: OrdersService,
    private readonly tickets: TicketService,
    private readonly reservations: ReservationsService,
    private readonly portalBookings: PortalBookingsService,
    private readonly adminPlaces: AdminPlacesService,
  ) {}

  @Get('destinations')
  async assignedDestinations(
    @CurrentActor() actor: Actor,
  ): Promise<{ data: AdminDestinationDetailDto[] }> {
    const scope = await this.scope.deskScope(actor);
    const destinations = await this.prisma.destination.findMany({
      where: scope === null ? { isActive: true } : { id: { in: scope }, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true },
    });
    const details = await Promise.all(
      destinations.map((d) => this.adminPlaces.getDestination(d.id)),
    );
    return { data: details };
  }

  @Get('arrivals')
  async arrivals(
    @CurrentActor() actor: Actor,
    @Query() query: AdminOrderQueryDto,
  ): Promise<{ data: AdminOrderListDto }> {
    const result = await this.orders.findAdminOrders(query);
    const orders = await this.scope.filterOrders(await this.scope.deskScope(actor), result.orders);
    return { data: { ...result, orders } };
  }

  @Get('unified-arrivals')
  async unifiedArrivals(
    @CurrentActor() actor: Actor,
    @Query() query: PortalBookingsQueryDto,
  ): Promise<{ data: UnifiedPortalBookingDto[] }> {
    return { data: await this.portalBookings.listUnifiedBookings(actor, 'desk', query) };
  }

  @Post('lookup')
  async lookup(
    @CurrentActor() actor: Actor,
    @Body() body: DeskLookupBody,
  ): Promise<{ data: DeskLookupDto }> {
    const input = body.query.trim();
    let ref = input.toUpperCase();
    if (input.startsWith('COASTLINE:')) {
      const verified = this.tickets.verify(input);
      if (!verified.valid || !verified.publicRef) {
        throw unprocessable('This ticket QR code is not valid.');
      }
      ref = verified.publicRef.toUpperCase();
    }
    return { data: await this.find(actor, ref) };
  }

  @Post('bookings/:ref/check-in')
  async checkIn(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: DeskLookupDto }> {
    const reference = ref.trim().toUpperCase();
    await this.find(actor, reference);

    if (RESERVATION_REF.test(reference)) {
      return {
        data: {
          kind: 'reservation',
          reservation: await this.reservations.adminCheckIn(actor, reference, requestId),
        },
      };
    }
    if (/^RIDE-/i.test(reference)) {
      await this.portalBookings.checkInBooking(actor, 'desk', 'RIDE_JOB', reference, requestId);
      return { data: await this.portalBookings.lookupExtendedTicket(actor, 'desk', reference) };
    }
    if (OFFERING_REF.test(reference)) {
      await this.portalBookings.checkInBooking(actor, 'desk', 'OFFERING', reference, requestId);
      return { data: await this.portalBookings.lookupExtendedTicket(actor, 'desk', reference) };
    }
    if (PHOTO_JOB_REF.test(reference)) {
      await this.portalBookings.checkInBooking(actor, 'desk', 'PHOTO_JOB', reference, requestId);
      return { data: await this.portalBookings.lookupExtendedTicket(actor, 'desk', reference) };
    }
    return {
      data: {
        kind: 'order',
        order: await this.orders.adminCheckIn(actor, reference, {}, requestId),
      },
    };
  }

  @Get('alerts')
  async listAlerts(
    @CurrentActor() actor: Actor,
    @Query('destination') destination?: string,
  ): Promise<{ data: PortalAlertDto[] }> {
    const scope = await this.scope.deskScope(actor);
    return { data: await this.adminPlaces.listAlerts(scope, destination) };
  }

  @Post('alerts')
  async createAlert(
    @CurrentActor() actor: Actor,
    @Body() dto: CreatePortalAlertDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalAlertDto }> {
    const scope = await this.scope.deskScope(actor);
    return { data: await this.adminPlaces.createAlert(actor, scope, dto, requestId) };
  }

  @Post('alerts/:id/end')
  async endAlert(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalAlertDto }> {
    const scope = await this.scope.deskScope(actor);
    return { data: await this.adminPlaces.endAlert(actor, scope, id, requestId) };
  }

  /** Looks a reference up and enforces desk scope; 404 for unknown and out-of-scope alike. */
  private async find(actor: Actor, ref: string): Promise<DeskLookupDto> {
    const scope = await this.scope.deskScope(actor);
    if (ORDER_REF.test(ref)) {
      if (!this.scope.inScope(scope, await this.scope.orderDestinationId(ref))) {
        throw notFound(`Booking ${ref} was not found.`);
      }
      const list = await this.orders.findAdminOrders({ ref });
      const order = list.orders.find((item) => item.publicRef.toUpperCase() === ref);
      if (!order) throw notFound(`Booking ${ref} was not found.`);
      return { kind: 'order', order };
    }
    if (RESERVATION_REF.test(ref)) {
      if (!this.scope.inScope(scope, await this.scope.reservationDestinationId(ref))) {
        throw notFound(`Reservation ${ref} was not found.`);
      }
      return { kind: 'reservation', reservation: await this.reservations.adminGet(ref) };
    }
    if (OFFERING_REF.test(ref) || PHOTO_JOB_REF.test(ref) || /^RIDE-/i.test(ref)) {
      return this.portalBookings.lookupExtendedTicket(actor, 'desk', ref);
    }
    if (/^FO-/i.test(ref)) {
      throw unprocessable('Food orders are handled by the venue kitchen, not at the desk.');
    }
    throw unprocessable(
      'References look like BK-20261117-AB12, HTL-20261117-AB12, RS-20261117-AB12, ACT-12AB34 or PJ-20261117-AB12.',
    );
  }
}

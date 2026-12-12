import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  AdminFoodOrderDto,
  AdminMenuCategoryDto,
  AdminMenuItemDto,
  AdminProviderDetailDto,
  AdminReservationDto,
  DeskLookupDto,
  DiningAdminOverviewDto,
  DiningAdminVenueDto,
  OfferingSlotDto,
  PortalBookingEngine,
  PortalListingDetailDto,
  PortalListingSummaryDto,
  ProviderDashboardDto,
  ProviderSlotCalendarDto,
  UnifiedPortalBookingDto,
} from '@coastline/api-contracts';
import { PORTAL_BOOKING_ENGINES } from '@coastline/api-contracts';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { forbidden, notFound, unprocessable } from '../../common/errors/api-errors';
import { OrdersService } from '../bookings/orders.service';
import { TicketService } from '../bookings/ticket.service';
import { DiningAdminService } from '../dining/admin/dining-admin.service';
import {
  CreateMenuCategoryDto,
  CreateMenuItemDto,
  DiningOverviewQueryDto,
  UpdateDiningVenueDto,
  UpdateMenuItemDto,
} from '../dining/admin/dto/dining-admin.dto';
import { AdminFoodOrderQueryDto } from '../dining/delivery/dto/admin-food-order-query.dto';
import { UpdateFoodOrderStatusDto } from '../dining/delivery/dto/update-food-order-status.dto';
import { FoodOrdersService } from '../dining/delivery/food-orders.service';
import { AdminReservationQueryDto } from '../dining/reservations/dto/admin-reservation-query.dto';
import { CancelReservationDto } from '../dining/reservations/dto/cancel-reservation.dto';
import { ReservationsService } from '../dining/reservations/reservations.service';
import {
  BlockOfferingSlotDto,
  CreateOfferingDto,
  CreateProviderListingDto,
  PortalBookingsQueryDto,
  PortalCancelReasonDto,
  ProviderApplicationDto,
  UpdateBeachPointPortalDto,
  UpdateDiningTableDto,
  UpdateHotelRoomStatusDto,
  UpdateHotelRoomTypeDto,
  UpdateOfferingDto,
  UpdateProviderListingDto,
  UpdateProviderProfileDto,
  UpdateSunbedPortalDto,
} from './dto/portals.dto';
import { PortalBookingsService } from './portal-bookings.service';
import { PortalListingsService } from './portal-listings.service';
import { ProvidersPortalService } from './providers-portal.service';
import { WorkspaceScopeService } from './workspace-scope.service';

const OWNER_ONLY_VENUE = 'Only the business owner can change venue settings and deposits.';
const OWNER_ONLY_MENU = 'Only the business owner can change menu names and prices.';

class ProviderTicketValidateDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  query!: string;
}

function parseEngine(raw: string): PortalBookingEngine {
  const upper = raw.toUpperCase() as PortalBookingEngine;
  if (!(PORTAL_BOOKING_ENGINES as readonly string[]).includes(upper)) {
    throw unprocessable(`Unknown booking engine "${raw}".`);
  }
  return upper;
}

/**
 * Provider portal (`/provider`, api.md section 5): scoped strictly to the
 * providers the caller belongs to via `provider_members`. ADMIN sees all.
 * `STAFF` members may check in guests, run the kitchen, toggle sold-out items,
 * and block/unblock slots or rooms, but cannot alter prices, deposits, or
 * business/listing settings.
 */
@ApiTags('provider')
@Controller('provider')
@Roles('PROVIDER', 'ADMIN')
export class ProviderController {
  constructor(
    private readonly scope: WorkspaceScopeService,
    private readonly dining: DiningAdminService,
    private readonly reservations: ReservationsService,
    private readonly foodOrders: FoodOrdersService,
    private readonly orders: OrdersService,
    private readonly tickets: TicketService,
    private readonly providersPortal: ProvidersPortalService,
    private readonly portalListings: PortalListingsService,
    private readonly portalBookings: PortalBookingsService,
  ) {}

  /* ------------------------------------------------------------------------ */
  /* Onboarding & Business Profile                                            */
  /* ------------------------------------------------------------------------ */

  @Post('applications')
  @Roles('TOURIST', 'PROVIDER', 'ADMIN')
  async apply(
    @CurrentActor() actor: Actor,
    @Body() dto: ProviderApplicationDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminProviderDetailDto }> {
    return { data: await this.providersPortal.submitApplication(actor, dto, requestId) };
  }

  @Get('me')
  async myProviders(@CurrentActor() actor: Actor): Promise<{ data: AdminProviderDetailDto[] }> {
    return { data: await this.providersPortal.listMyProviders(actor) };
  }

  @Patch('me/:providerId')
  async updateMyProvider(
    @CurrentActor() actor: Actor,
    @Param('providerId') providerId: string,
    @Body() dto: UpdateProviderProfileDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminProviderDetailDto }> {
    return {
      data: await this.providersPortal.updateMyProviderProfile(actor, providerId, dto, requestId),
    };
  }

  /* ------------------------------------------------------------------------ */
  /* Multi-Engine Dashboard & Unified Bookings                                */
  /* ------------------------------------------------------------------------ */

  @Get('dashboard')
  async dashboard(
    @CurrentActor() actor: Actor,
    @Query('date') date?: string,
  ): Promise<{ data: ProviderDashboardDto }> {
    return { data: await this.portalBookings.getProviderDashboard(actor, date) };
  }

  @Get('bookings')
  async listBookings(
    @CurrentActor() actor: Actor,
    @Query() query: PortalBookingsQueryDto,
  ): Promise<{ data: UnifiedPortalBookingDto[] }> {
    return { data: await this.portalBookings.listUnifiedBookings(actor, 'provider', query) };
  }

  @Post('bookings/:engine/:ref/check-in')
  async checkInBooking(
    @CurrentActor() actor: Actor,
    @Param('engine') engine: string,
    @Param('ref') ref: string,
    @Headers('x-request-id') requestId?: string,
  ) {
    return {
      data: await this.portalBookings.checkInBooking(
        actor,
        'provider',
        parseEngine(engine),
        ref,
        requestId,
      ),
    };
  }

  @Post('bookings/:engine/:ref/cancel')
  async cancelBooking(
    @CurrentActor() actor: Actor,
    @Param('engine') engine: string,
    @Param('ref') ref: string,
    @Body() dto: PortalCancelReasonDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    return {
      data: await this.portalBookings.cancelBooking(
        actor,
        'provider',
        parseEngine(engine),
        ref,
        dto.reason,
        requestId,
      ),
    };
  }

  @Post('bookings/:engine/:ref/no-show')
  async markNoShow(
    @CurrentActor() actor: Actor,
    @Param('engine') engine: string,
    @Param('ref') ref: string,
    @Headers('x-request-id') requestId?: string,
  ) {
    return {
      data: await this.portalBookings.markNoShow(
        actor,
        'provider',
        parseEngine(engine),
        ref,
        requestId,
      ),
    };
  }

  @Post('tickets/validate')
  async validateTicket(
    @CurrentActor() actor: Actor,
    @Body() body: ProviderTicketValidateDto,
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
    if (/^(BK|HTL)-/i.test(ref)) {
      const engine = ref.startsWith('HTL-') ? 'STAY' : 'SUNBED';
      await this.portalBookings.assertBookingScope(actor, 'provider', engine, ref);
      const list = await this.orders.findAdminOrders({ ref });
      const order = list.orders.find((o) => o.publicRef.toUpperCase() === ref);
      if (!order) throw notFound(`Booking ${ref} was not found.`);
      return { data: { kind: 'order', order } };
    }
    if (/^RS-/i.test(ref)) {
      await this.scope.assertVenue(actor, await this.scope.reservationVenueId(ref));
      return { data: { kind: 'reservation', reservation: await this.reservations.adminGet(ref) } };
    }
    if (/^(ACT|PJOB|PJ|PH|RIDE)-/i.test(ref)) {
      return { data: await this.portalBookings.lookupExtendedTicket(actor, 'provider', ref) };
    }
    throw unprocessable('Unrecognized ticket reference.');
  }

  /* ------------------------------------------------------------------------ */
  /* Unified Listings, Revisions, Offerings & Engine Inventory                */
  /* ------------------------------------------------------------------------ */

  @Get('listings')
  async listListings(@CurrentActor() actor: Actor): Promise<{ data: PortalListingSummaryDto[] }> {
    return { data: await this.portalListings.listProviderListings(actor) };
  }

  @Post('listings')
  async createListing(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateProviderListingDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalListingDetailDto }> {
    return { data: await this.portalListings.createProviderListing(actor, dto, requestId) };
  }

  @Get('listings/:id')
  async getListing(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
  ): Promise<{ data: PortalListingDetailDto }> {
    return { data: await this.portalListings.getListingDetail(actor, id, 'provider') };
  }

  @Patch('listings/:id')
  async updateListing(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateProviderListingDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalListingDetailDto }> {
    return { data: await this.portalListings.updateProviderListing(actor, id, dto, requestId) };
  }

  @Post('listings/:id/submit')
  async submitListing(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalListingDetailDto }> {
    return { data: await this.portalListings.submitListingForReview(actor, id, requestId) };
  }

  @Post('listings/:id/archive')
  async archiveListing(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalListingDetailDto }> {
    return { data: await this.portalListings.archiveListing(actor, id, requestId) };
  }

  @Post('listings/:id/offerings')
  async createOffering(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: CreateOfferingDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalListingDetailDto }> {
    return { data: await this.portalListings.createOffering(actor, id, dto, requestId) };
  }

  @Patch('offerings/:id')
  async updateOffering(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateOfferingDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    return { data: await this.portalListings.updateOffering(actor, id, dto, requestId) };
  }

  @Get('listings/:id/slots')
  async listingSlots(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Query('date') date?: string,
  ): Promise<{ data: ProviderSlotCalendarDto }> {
    return { data: await this.portalListings.getProviderSlotCalendar(actor, id, date) };
  }

  @Post('slots/:id/block')
  async blockSlot(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: BlockOfferingSlotDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: OfferingSlotDto }> {
    return { data: await this.portalListings.blockOfferingSlot(actor, id, dto, requestId) };
  }

  @Patch('room-types/:id')
  async updateRoomType(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateHotelRoomTypeDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    await this.scope.assertServiceType(actor, 'STAY');
    return { data: await this.portalListings.updateHotelRoomType(actor, id, dto, requestId) };
  }

  @Patch('hotel-rooms/:id')
  async updateHotelRoom(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateHotelRoomStatusDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    await this.scope.assertServiceType(actor, 'STAY');
    return { data: await this.portalListings.updateHotelRoomStatus(actor, id, dto, requestId) };
  }

  @Patch('beach-points/:code')
  async updateBeachPoint(
    @CurrentActor() actor: Actor,
    @Param('code') code: string,
    @Body() dto: UpdateBeachPointPortalDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    await this.scope.assertServiceType(actor, 'SUNBED');
    return { data: await this.portalListings.updateBeachPoint(actor, code, dto, requestId) };
  }

  @Patch('sunbeds/:id')
  async updateSunbed(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateSunbedPortalDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    await this.scope.assertServiceType(actor, 'SUNBED');
    return { data: await this.portalListings.updateSunbed(actor, id, dto, requestId) };
  }

  @Patch('dining-tables/:id')
  async updateDiningTable(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateDiningTableDto,
    @Headers('x-request-id') requestId?: string,
  ) {
    await this.scope.assertServiceType(actor, 'DINING');
    return { data: await this.portalListings.updateDiningTable(actor, id, dto, requestId) };
  }

  /* ------------------------------------------------------------------------ */
  /* Dining Venue, Table & Kitchen Endpoints (Preserved + Scoped)             */
  /* ------------------------------------------------------------------------ */

  @Get('today')
  async today(
    @CurrentActor() actor: Actor,
    @Query() query: DiningOverviewQueryDto,
  ): Promise<{ data: DiningAdminOverviewDto }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const venues = await this.scope.venueScope(actor);
    return { data: await this.dining.getOverview(query.date, venues ?? undefined) };
  }

  @Get('venues')
  async venues(@CurrentActor() actor: Actor): Promise<{ data: DiningAdminVenueDto[] }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const venues = await this.scope.venueScope(actor);
    return { data: await this.dining.listVenues(venues ?? undefined) };
  }

  @Patch('venues/:code')
  async updateVenue(
    @CurrentActor() actor: Actor,
    @Param('code') code: string,
    @Body() dto: UpdateDiningVenueDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: DiningAdminVenueDto }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const venueId = await this.scope.venueIdByCode(code);
    await this.scope.assertVenue(actor, venueId, { ownerOnly: OWNER_ONLY_VENUE });
    return { data: await this.dining.updateVenue(actor, code.toUpperCase(), dto, requestId) };
  }

  @Post('venues/:code/menu-categories')
  async createMenuCategory(
    @CurrentActor() actor: Actor,
    @Param('code') code: string,
    @Body() dto: CreateMenuCategoryDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminMenuCategoryDto }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const venueId = await this.scope.venueIdByCode(code);
    await this.scope.assertVenue(actor, venueId, { ownerOnly: OWNER_ONLY_MENU });
    return { data: await this.dining.createMenuCategory(actor, code, dto, requestId) };
  }

  @Post('venues/:code/menu-items')
  async createMenuItem(
    @CurrentActor() actor: Actor,
    @Param('code') code: string,
    @Body() dto: CreateMenuItemDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminMenuItemDto }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const venueId = await this.scope.venueIdByCode(code);
    await this.scope.assertVenue(actor, venueId, { ownerOnly: OWNER_ONLY_MENU });
    return { data: await this.dining.createMenuItem(actor, code, dto, requestId) };
  }

  @Patch('menu-items/:id')
  async updateMenuItem(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateMenuItemDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminMenuItemDto }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const venueId = await this.scope.menuItemVenueId(id);
    const role = await this.scope.venueRole(actor, venueId);
    const changed = Object.entries(dto).filter(([, value]) => value !== undefined);
    const staffSafe = changed.every(([key]) => key === 'isAvailable');
    if (role === 'STAFF' && !staffSafe) {
      throw forbidden(OWNER_ONLY_MENU);
    }
    return { data: await this.dining.updateMenuItem(actor, id, dto, requestId) };
  }

  @Delete('menu-items/:id')
  async archiveMenuItem(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: { id: string; archived: true } }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const venueId = await this.scope.menuItemVenueId(id);
    await this.scope.assertVenue(actor, venueId, { ownerOnly: OWNER_ONLY_MENU });
    return { data: await this.dining.archiveMenuItem(actor, id, requestId) };
  }

  @Get('reservations')
  async listReservations(
    @CurrentActor() actor: Actor,
    @Query() query: AdminReservationQueryDto,
  ): Promise<{ data: AdminReservationDto[] }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const codes = await this.scope.venueCodes(await this.scope.venueScope(actor));
    const all = await this.reservations.adminList(query);
    return { data: codes ? all.filter((item) => codes.has(item.venue.code)) : all };
  }

  @Post('reservations/:ref/check-in')
  async checkInReservation(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminReservationDto }> {
    await this.scope.assertServiceType(actor, 'DINING');
    await this.scope.assertVenue(actor, await this.scope.reservationVenueId(ref));
    return { data: await this.reservations.adminCheckIn(actor, ref, requestId) };
  }

  @Post('reservations/:ref/cancel')
  async cancelReservation(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: CancelReservationDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminReservationDto }> {
    await this.scope.assertServiceType(actor, 'DINING');
    await this.scope.assertVenue(actor, await this.scope.reservationVenueId(ref));
    return { data: await this.reservations.adminCancel(actor, ref, dto, requestId) };
  }

  @Get('food-orders')
  async listFoodOrders(
    @CurrentActor() actor: Actor,
    @Query() query: AdminFoodOrderQueryDto,
  ): Promise<{ data: AdminFoodOrderDto[] }> {
    await this.scope.assertServiceType(actor, 'DINING');
    const codes = await this.scope.venueCodes(await this.scope.venueScope(actor));
    const all = await this.foodOrders.listForKitchen(query);
    return { data: codes ? all.filter((item) => codes.has(item.venue.code)) : all };
  }

  @Post('food-orders/:ref/status')
  async changeFoodOrderStatus(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: UpdateFoodOrderStatusDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminFoodOrderDto }> {
    await this.scope.assertServiceType(actor, 'DINING');
    await this.scope.assertVenue(actor, await this.scope.foodOrderVenueId(ref));
    return { data: await this.foodOrders.changeStatus(actor, ref, dto, requestId) };
  }
}

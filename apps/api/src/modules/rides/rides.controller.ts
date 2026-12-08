import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  RideJobDto,
  RideQuoteRequestDto,
  RideVehicleOfferDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous, Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import {
  AttachRideRouteDto,
  BookRidePackageDto,
  RidePackageQueryDto,
  CounterRideBidDto,
  CreateRideQuoteRequestDto,
  CreateRideVehicleOfferDto,
  PayRideDto,
} from './dto/rides.dto';
import { RidesService } from './rides.service';

@ApiTags('rides')
@Controller('rides')
export class RidesController {
  constructor(private readonly service: RidesService) {}

  @AllowAnonymous()
  @Get('packages')
  async listPackages(@Query() query: RidePackageQueryDto) {
    return { data: await this.service.listPackages(query.destination) };
  }

  @Roles('TOURIST')
  @Post('packages/:slug/book')
  @Idempotent()
  async bookPackage(
    @CurrentActor() actor: Actor,
    @Param('slug') slug: string,
    @Body() dto: BookRidePackageDto,
  ) {
    return { data: await this.service.bookPackage(actor, slug, dto) };
  }

  @Roles('TOURIST')
  @Post('offers/:ref/accept-counter')
  @Idempotent()
  async acceptCounter(@CurrentActor() actor: Actor, @Param('ref') ref: string) {
    return { data: await this.service.acceptVehicleCounter(actor, ref) };
  }

  @Roles('TOURIST')
  @Post('requests')
  @Idempotent()
  async createRequest(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateRideQuoteRequestDto,
  ): Promise<{ data: RideQuoteRequestDto }> {
    return { data: await this.service.createRequest(actor, dto) };
  }

  @Get('requests/me')
  async listMyRequests(@CurrentActor() actor: Actor): Promise<{ data: RideQuoteRequestDto[] }> {
    return { data: await this.service.listMyRequests(actor) };
  }

  @Post('requests/:ref/cancel')
  async cancelRequest(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: RideQuoteRequestDto }> {
    return { data: await this.service.cancelRequest(actor, ref) };
  }

  @Post('bids/:bidId/counter')
  async counterBid(
    @CurrentActor() actor: Actor,
    @Param('bidId') bidId: string,
    @Body() dto: CounterRideBidDto,
  ): Promise<{ data: RideQuoteRequestDto }> {
    return { data: await this.service.sendCounterOffer(actor, bidId, dto) };
  }

  @Post('bids/:bidId/accept')
  @Idempotent()
  async acceptBid(
    @CurrentActor() actor: Actor,
    @Param('bidId') bidId: string,
    @Body() dto: PayRideDto,
  ): Promise<{ data: RideJobDto }> {
    return { data: await this.service.acceptBid(actor, bidId, dto) };
  }

  @Roles('TOURIST')
  @Post('offers')
  @Idempotent()
  async createVehicleOffer(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateRideVehicleOfferDto,
  ): Promise<{ data: RideVehicleOfferDto }> {
    return { data: await this.service.createVehicleOffer(actor, dto) };
  }

  @Get('offers/me')
  async listMyVehicleOffers(
    @CurrentActor() actor: Actor,
  ): Promise<{ data: RideVehicleOfferDto[] }> {
    return { data: await this.service.listMyVehicleOffers(actor) };
  }

  @Get('jobs/me')
  async listMyJobs(@CurrentActor() actor: Actor): Promise<{ data: RideJobDto[] }> {
    return { data: await this.service.listMyJobs(actor) };
  }

  @Post('jobs/:ref/attach-route')
  async attachRouteToJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: AttachRideRouteDto,
  ): Promise<{ data: RideJobDto }> {
    return { data: await this.service.attachRouteToJob(actor, ref, dto) };
  }

  @Post('jobs/:ref/settle')
  @Idempotent()
  async settleJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: PayRideDto,
  ): Promise<{ data: RideJobDto }> {
    return { data: await this.service.settleJob(actor, ref, dto) };
  }
}

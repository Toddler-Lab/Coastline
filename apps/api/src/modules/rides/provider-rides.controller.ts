import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  RideBidDto,
  RideJobDto,
  RideQuoteRequestDto,
  RideVehicleOfferDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import {
  CompleteRideJobDto,
  RespondRideCounterDto,
  RespondVehicleOfferDto,
  SubmitRideBidDto,
} from './dto/rides.dto';
import { RidesService } from './rides.service';

@ApiTags('provider-rides')
@Controller('provider/rides')
@Roles('PROVIDER', 'ADMIN')
export class ProviderRidesController {
  constructor(private readonly service: RidesService) {}

  @Get('requests')
  async listRequests(@CurrentActor() actor: Actor): Promise<{ data: RideQuoteRequestDto[] }> {
    return { data: await this.service.listProviderRequests(actor) };
  }

  @Post('requests/:ref/bids')
  async submitBid(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: SubmitRideBidDto,
  ): Promise<{ data: RideBidDto }> {
    return { data: await this.service.submitBid(actor, ref, dto) };
  }

  @Post('bids/:bidId/withdraw')
  async withdrawBid(
    @CurrentActor() actor: Actor,
    @Param('bidId') bidId: string,
  ): Promise<{ data: RideBidDto }> {
    return { data: await this.service.withdrawBid(actor, bidId) };
  }

  @Post('counters/:counterId/respond')
  async respondCounter(
    @CurrentActor() actor: Actor,
    @Param('counterId') counterId: string,
    @Body() dto: RespondRideCounterDto,
  ): Promise<{ data: RideBidDto }> {
    return { data: await this.service.respondToCounter(actor, counterId, dto) };
  }

  @Get('offers')
  async listOffers(@CurrentActor() actor: Actor): Promise<{ data: RideVehicleOfferDto[] }> {
    return { data: await this.service.listProviderVehicleOffers(actor) };
  }

  @Post('offers/:ref/respond')
  async respondOffer(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: RespondVehicleOfferDto,
  ): Promise<{ data: RideVehicleOfferDto }> {
    return { data: await this.service.respondToVehicleOffer(actor, ref, dto) };
  }

  @Get('jobs')
  async listJobs(@CurrentActor() actor: Actor): Promise<{ data: RideJobDto[] }> {
    return { data: await this.service.listProviderJobs(actor) };
  }

  @Post('jobs/:ref/start')
  async startJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: RideJobDto }> {
    return { data: await this.service.startJob(actor, ref) };
  }

  @Post('jobs/:ref/complete')
  async completeJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: CompleteRideJobDto,
  ): Promise<{ data: RideJobDto }> {
    return { data: await this.service.completeJob(actor, ref, dto) };
  }
}

import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  BidDto,
  PhotographerDetailDto,
  PhotoJobDto,
  QuoteRequestDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import {
  DeliverJobDto,
  SubmitBidDto,
  UpdateBidDto,
  UpdatePhotographerProfileDto,
} from './dto/photographers.dto';
import { PhotographersService } from './photographers.service';

@ApiTags('provider-photographers')
@Controller('provider')
@Roles('PROVIDER', 'ADMIN')
export class ProviderPhotographersController {
  constructor(private readonly service: PhotographersService) {}

  @Get('photographer/profile')
  async getProfile(@CurrentActor() actor: Actor): Promise<{ data: PhotographerDetailDto }> {
    return { data: await this.service.getProviderProfile(actor) };
  }

  @Patch('photographer/profile')
  async updateProfile(
    @CurrentActor() actor: Actor,
    @Body() dto: UpdatePhotographerProfileDto,
  ): Promise<{ data: PhotographerDetailDto }> {
    return { data: await this.service.updateProviderProfile(actor, dto) };
  }

  @Get('requests')
  async listRequests(@CurrentActor() actor: Actor): Promise<{ data: QuoteRequestDto[] }> {
    return { data: await this.service.listProviderRequests(actor) };
  }

  @Post('requests/:ref/bids')
  async submitBid(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: SubmitBidDto,
  ): Promise<{ data: BidDto }> {
    return { data: await this.service.submitBid(actor, ref, dto) };
  }

  @Patch('bids/:id')
  async updateBid(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateBidDto,
  ): Promise<{ data: BidDto }> {
    return { data: await this.service.updateBid(actor, id, dto) };
  }

  @Post('bids/:id/withdraw')
  async withdrawBid(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
  ): Promise<{ data: BidDto }> {
    return { data: await this.service.withdrawBid(actor, id) };
  }

  @Post('counters/:id/accept')
  async acceptCounter(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
  ): Promise<{ data: BidDto }> {
    return { data: await this.service.respondToCounter(actor, id, 'accept') };
  }

  @Post('counters/:id/decline')
  async declineCounter(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
  ): Promise<{ data: BidDto }> {
    return { data: await this.service.respondToCounter(actor, id, 'decline') };
  }

  @Get('jobs')
  async listJobs(@CurrentActor() actor: Actor): Promise<{ data: PhotoJobDto[] }> {
    return { data: await this.service.listProviderJobs(actor) };
  }

  @Post('jobs/:ref/approve')
  async approveJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.approveJob(actor, ref) };
  }

  @Post('jobs/:ref/decline')
  async declineJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.declineJob(actor, ref) };
  }

  @Post('jobs/:ref/start')
  async startJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.startJob(actor, ref) };
  }

  @Post('jobs/:ref/deliver')
  async deliverJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: DeliverJobDto,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.deliverJob(actor, ref, dto) };
  }
}

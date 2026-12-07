import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  BidDto,
  PhotographerDetailDto,
  PhotographerSummaryDto,
  PhotoJobDto,
  QuoteRequestDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import {
  AcceptBidDto,
  CounterBidDto,
  CreateQuoteRequestDto,
  DirectBookPhotographerDto,
  DisputeJobDto,
  PhotographerListQueryDto,
  ReviewJobDto,
  SelectJobPhotosDto,
  SendJobMessageDto,
} from './dto/photographers.dto';
import { PhotographersService } from './photographers.service';

@ApiTags('photographers')
@Controller()
export class PhotographersController {
  constructor(private readonly service: PhotographersService) {}

  @AllowAnonymous()
  @Get('photographers')
  async list(
    @Query() query: PhotographerListQueryDto,
  ): Promise<{ data: PhotographerSummaryDto[] }> {
    return { data: await this.service.listPhotographers(query) };
  }

  @AllowAnonymous()
  @Get('photographers/:publicId')
  async detail(@Param('publicId') publicId: string): Promise<{ data: PhotographerDetailDto }> {
    return { data: await this.service.getPhotographer(publicId) };
  }

  @Idempotent()
  @Post('photographers/:publicId/book')
  async directBook(
    @CurrentActor() actor: Actor,
    @Param('publicId') publicId: string,
    @Body() dto: DirectBookPhotographerDto,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.directBook(actor, publicId, dto) };
  }

  @Post('quote-requests')
  async createRequest(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateQuoteRequestDto,
  ): Promise<{ data: QuoteRequestDto }> {
    return { data: await this.service.createQuoteRequest(actor, dto) };
  }

  @Get('quote-requests/me')
  async myRequests(@CurrentActor() actor: Actor): Promise<{ data: QuoteRequestDto[] }> {
    return { data: await this.service.listTouristRequests(actor) };
  }

  @Get('quote-requests/:ref')
  async getRequest(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: QuoteRequestDto }> {
    return { data: await this.service.getTouristRequest(actor, ref) };
  }

  @Post('quote-requests/:ref/cancel')
  async cancelRequest(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: QuoteRequestDto }> {
    return { data: await this.service.cancelQuoteRequest(actor, ref) };
  }

  @Post('bids/:id/counter')
  async counterBid(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: CounterBidDto,
  ): Promise<{ data: BidDto }> {
    return { data: await this.service.counterBid(actor, id, dto) };
  }

  @Idempotent()
  @Post('bids/:id/accept')
  async acceptBid(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: AcceptBidDto,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.acceptBid(actor, id, dto) };
  }

  @Get('photo-jobs/me')
  async myJobs(@CurrentActor() actor: Actor): Promise<{ data: PhotoJobDto[] }> {
    return { data: await this.service.listTouristJobs(actor) };
  }

  @Get('photo-jobs/:ref')
  async getJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.getJob(actor, ref) };
  }

  @Idempotent()
  @Post('photo-jobs/:ref/selection')
  async selectPhotos(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: SelectJobPhotosDto,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.selectJobPhotos(actor, ref, dto) };
  }

  @Post('photo-jobs/:ref/dispute')
  async disputeJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: DisputeJobDto,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.disputeJob(actor, ref, dto) };
  }

  @Post('photo-jobs/:ref/review')
  async reviewJob(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: ReviewJobDto,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.reviewJob(actor, ref, dto) };
  }

  @Post('photo-jobs/:ref/messages')
  async sendMessage(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: SendJobMessageDto,
  ): Promise<{ data: PhotoJobDto }> {
    return { data: await this.service.sendMessage(actor, ref, dto) };
  }
}

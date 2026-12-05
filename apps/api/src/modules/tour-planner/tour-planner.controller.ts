import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  ComputeTourRouteResponse,
  PlannerCatalogResponse,
  SharedTourRouteDto,
  TourPlacePoint,
  TourRoutePresetDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import {
  ComputeTourRouteDto,
  CreateSharedTourRouteDto,
  GeocodeQueryDto,
} from './dto/tour-planner.dto';
import { TourPlannerService } from './tour-planner.service';

@ApiTags('tour-planner')
@Controller('tour-planner')
export class TourPlannerController {
  constructor(private readonly service: TourPlannerService) {}

  @AllowAnonymous()
  @Get('catalog')
  async getCatalog(
    @Query('destination') destination?: string,
  ): Promise<{ data: PlannerCatalogResponse }> {
    return { data: await this.service.getCatalog(destination?.trim() || undefined) };
  }

  @AllowAnonymous()
  @Get('presets')
  getPresets(): { data: TourRoutePresetDto[] } {
    return { data: this.service.getPresets() };
  }

  @AllowAnonymous()
  @Get('geocode')
  async geocode(@Query() query: GeocodeQueryDto): Promise<{ data: TourPlacePoint[] }> {
    return { data: await this.service.geocode(query.q ?? '') };
  }

  @AllowAnonymous()
  @Post('route')
  async computeRoute(
    @Body() dto: ComputeTourRouteDto,
  ): Promise<{ data: ComputeTourRouteResponse }> {
    return { data: await this.service.computeRoute(dto) };
  }

  @AllowAnonymous()
  @Post('routes')
  async createSharedRoute(
    @CurrentActor() actor: Actor | null,
    @Body() dto: CreateSharedTourRouteDto,
  ): Promise<{ data: SharedTourRouteDto }> {
    return { data: await this.service.createSharedRoute(actor, dto) };
  }

  @AllowAnonymous()
  @Get('routes/:shareCode')
  async getSharedRoute(
    @Param('shareCode') shareCode: string,
  ): Promise<{ data: SharedTourRouteDto }> {
    return { data: await this.service.getSharedRoute(shareCode) };
  }
}

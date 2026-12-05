import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  AdminDestinationDetailDto,
  AdminDestinationDto,
  AdminEmergencyContactDto,
  AdminSpotDto,
  PortalAlertDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { AdminPlacesService } from './admin-places.service';
import {
  CreateDestinationDto,
  CreatePortalAlertDto,
  CreateSpotDto,
  ReorderSpotsDto,
  UpdateDestinationDto,
  UpdateSpotDto,
  UpsertEmergencyContactDto,
} from './dto/portals.dto';

@ApiTags('admin-places')
@Controller('admin')
@Roles('ADMIN')
export class AdminPlacesController {
  constructor(private readonly service: AdminPlacesService) {}

  @Get('destinations')
  async listDestinations(): Promise<{ data: AdminDestinationDto[] }> {
    return { data: await this.service.listDestinations() };
  }

  @Get('destinations/:idOrSlug')
  async getDestination(
    @Param('idOrSlug') idOrSlug: string,
  ): Promise<{ data: AdminDestinationDetailDto }> {
    return { data: await this.service.getDestination(idOrSlug) };
  }

  @Post('destinations')
  async createDestination(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateDestinationDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminDestinationDto }> {
    return { data: await this.service.createDestination(actor, dto, requestId) };
  }

  @Patch('destinations/:id')
  async updateDestination(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateDestinationDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminDestinationDetailDto }> {
    return { data: await this.service.updateDestination(actor, id, dto, requestId) };
  }

  @Post('destinations/:id/spots')
  async createSpot(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: CreateSpotDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminSpotDto }> {
    return { data: await this.service.createSpot(actor, id, dto, requestId) };
  }

  @Patch('spots/:id')
  async updateSpot(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateSpotDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminSpotDto }> {
    return { data: await this.service.updateSpot(actor, id, dto, requestId) };
  }

  @Post('destinations/:id/spots/reorder')
  async reorderSpots(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: ReorderSpotsDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminSpotDto[] }> {
    return { data: await this.service.reorderSpots(actor, id, dto, requestId) };
  }

  @Post('destinations/:id/emergency-contacts')
  async createEmergencyContact(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpsertEmergencyContactDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminEmergencyContactDto }> {
    return { data: await this.service.createEmergencyContact(actor, id, dto, requestId) };
  }

  @Patch('emergency-contacts/:id')
  async updateEmergencyContact(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpsertEmergencyContactDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminEmergencyContactDto }> {
    return { data: await this.service.updateEmergencyContact(actor, id, dto, requestId) };
  }

  @Delete('emergency-contacts/:id')
  async deleteEmergencyContact(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: { deleted: true } }> {
    return { data: await this.service.deleteEmergencyContact(actor, id, requestId) };
  }

  @Get('alerts')
  async listAlerts(
    @Query('destination') destination?: string,
  ): Promise<{ data: PortalAlertDto[] }> {
    return { data: await this.service.listAlerts(null, destination) };
  }

  @Post('alerts')
  async createAlert(
    @CurrentActor() actor: Actor,
    @Body() dto: CreatePortalAlertDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalAlertDto }> {
    return { data: await this.service.createAlert(actor, null, dto, requestId) };
  }

  @Post('alerts/:id/end')
  async endAlert(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalAlertDto }> {
    return { data: await this.service.endAlert(actor, null, id, requestId) };
  }
}

import { Body, Controller, Delete, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AdminProviderDetailDto, AdminProviderSummaryDto } from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import {
  AdminProviderQueryDto,
  ProviderDecisionDto,
  UpsertProviderMemberDto,
  UpsertProviderServiceTypeDto,
} from './dto/portals.dto';
import { ProvidersPortalService } from './providers-portal.service';

@ApiTags('admin-providers')
@Controller('admin/providers')
@Roles('ADMIN')
export class AdminProvidersController {
  constructor(private readonly service: ProvidersPortalService) {}

  @Get()
  async list(@Query() query: AdminProviderQueryDto): Promise<{ data: AdminProviderSummaryDto[] }> {
    return { data: await this.service.listAdminProviders(query) };
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<{ data: AdminProviderDetailDto }> {
    return { data: await this.service.getAdminProvider(id) };
  }

  @Post(':id/decision')
  async decide(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: ProviderDecisionDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminProviderDetailDto }> {
    return { data: await this.service.decideProvider(actor, id, dto, requestId) };
  }

  @Post(':id/service-types')
  async upsertServiceType(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpsertProviderServiceTypeDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminProviderDetailDto }> {
    return { data: await this.service.upsertServiceType(actor, id, dto, requestId) };
  }

  @Post(':id/members')
  async upsertMember(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpsertProviderMemberDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminProviderDetailDto }> {
    return { data: await this.service.upsertMember(actor, id, dto, requestId) };
  }

  @Delete(':id/members/:userId')
  async removeMember(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminProviderDetailDto }> {
    return { data: await this.service.removeMember(actor, id, userId, requestId) };
  }
}

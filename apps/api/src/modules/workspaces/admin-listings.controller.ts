import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  ListingRevisionDto,
  ListingRevisionStatus,
  PortalListingDetailDto,
  PortalListingSummaryDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import {
  AdminListingQueryDto,
  ListingDecisionDto,
  RevisionDecisionDto,
} from './dto/portals.dto';
import { PortalListingsService } from './portal-listings.service';

@ApiTags('admin-listings')
@Controller('admin')
@Roles('ADMIN')
export class AdminListingsController {
  constructor(private readonly service: PortalListingsService) {}

  @Get('listings')
  async listListings(
    @Query() query: AdminListingQueryDto,
  ): Promise<{ data: PortalListingSummaryDto[] }> {
    return { data: await this.service.listAdminListings(query) };
  }

  @Get('listings/:id')
  async getListing(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
  ): Promise<{ data: PortalListingDetailDto }> {
    return { data: await this.service.getListingDetail(actor, id, 'admin') };
  }

  @Post('listings/:id/decision')
  async decideListing(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: ListingDecisionDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PortalListingDetailDto }> {
    return { data: await this.service.decideListing(actor, id, dto, requestId) };
  }

  @Get('revisions')
  async listRevisions(
    @Query('status') status?: ListingRevisionStatus,
  ): Promise<{ data: ListingRevisionDto[] }> {
    return { data: await this.service.listRevisions(status) };
  }

  @Post('revisions/:id/decision')
  async decideRevision(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: RevisionDecisionDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: ListingRevisionDto }> {
    return { data: await this.service.decideRevision(actor, id, dto, requestId) };
  }
}

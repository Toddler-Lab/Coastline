import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import {
  CLAIM_STATUSES,
  type ClaimStatus,
  type FoundItemBoardDto,
  type LostFoundClaimDto,
  type LostFoundDetailDto,
  type LostFoundOwnItemDto,
  type LostFoundStaffClaimDto,
  type LostFoundStaffItemDto,
  type LostFoundStaffRowDto,
  type MyLostFoundDto,
  type SubmitClaimResultDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous, Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import {
  BoardQueryDto,
  CreateLostFoundReportDto,
  DisposeItemDto,
  HandoverDto,
  LogFoundItemDto,
  ReceiveFoundItemDto,
  RejectClaimDto,
  StaffListQueryDto,
  SubmitClaimDto,
} from './dto/lost-found.dto';
import { LostFoundService } from './lost-found.service';

class ClaimsQueryDto {
  @IsOptional()
  @IsEnum(CLAIM_STATUSES)
  status?: ClaimStatus;
}

/** Visitors: public board, own reports and claims (api.md sections 3 and 4). */
@ApiTags('lost-found')
@Controller('lost-found')
export class LostFoundController {
  constructor(private readonly service: LostFoundService) {}

  @Get()
  @AllowAnonymous()
  async board(@Query() query: BoardQueryDto): Promise<{ data: FoundItemBoardDto }> {
    return { data: await this.service.board(query) };
  }

  @Get('me')
  async mine(@CurrentActor() actor: Actor): Promise<{ data: MyLostFoundDto }> {
    return { data: await this.service.mine(actor) };
  }

  @Post()
  @Idempotent()
  async create(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateLostFoundReportDto,
  ): Promise<{ data: LostFoundOwnItemDto }> {
    return { data: await this.service.createReport(actor, dto) };
  }

  @Post('claims/:ref/cancel')
  async cancelClaim(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: LostFoundClaimDto }> {
    return { data: await this.service.cancelClaim(actor, ref) };
  }

  @Get(':ref')
  @AllowAnonymous()
  async detail(
    @CurrentActor() actor: Actor | undefined,
    @Param('ref') ref: string,
  ): Promise<{ data: LostFoundDetailDto }> {
    return { data: await this.service.detail(ref, actor) };
  }

  @Post(':ref/claims')
  @Idempotent()
  async claim(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: SubmitClaimDto,
  ): Promise<{ data: SubmitClaimResultDto }> {
    return { data: await this.service.submitClaim(actor, ref, dto) };
  }

  @Post(':ref/close')
  async close(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: LostFoundOwnItemDto }> {
    return { data: await this.service.closeOwn(actor, ref) };
  }

  @Post(':ref/renew')
  async renew(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: LostFoundOwnItemDto }> {
    return { data: await this.service.renewOwn(actor, ref) };
  }
}

/** Spot desk (api.md section 6), scoped by desk assignment. */
@ApiTags('desk')
@Controller('desk')
@Roles('DESK', 'ADMIN')
export class DeskLostFoundController {
  constructor(private readonly service: LostFoundService) {}

  @Get('lost-found')
  async list(
    @CurrentActor() actor: Actor,
    @Query() query: StaffListQueryDto,
  ): Promise<{ data: LostFoundStaffRowDto[] }> {
    return { data: await this.service.staffList(actor, query) };
  }

  @Post('lost-found')
  @Idempotent()
  async log(
    @CurrentActor() actor: Actor,
    @Body() dto: LogFoundItemDto,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.logFoundAtDesk(actor, dto) };
  }

  @Get('lost-found/:ref')
  async detail(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.staffDetail(actor, ref) };
  }

  @Post('lost-found/:ref/receive')
  async receive(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: ReceiveFoundItemDto,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.receive(actor, ref, dto) };
  }

  @Post('lost-found/:ref/dispose')
  async dispose(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: DisposeItemDto,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.dispose(actor, ref, dto) };
  }

  @Post('matches/:id/confirm')
  async confirmMatch(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.decideMatch(actor, id, 'CONFIRMED') };
  }

  @Post('matches/:id/dismiss')
  async dismissMatch(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.decideMatch(actor, id, 'DISMISSED') };
  }

  @Get('claims')
  async claims(
    @CurrentActor() actor: Actor,
    @Query() query: ClaimsQueryDto,
  ): Promise<{ data: LostFoundStaffClaimDto[] }> {
    return { data: await this.service.claimsQueue(actor, query.status) };
  }

  @Post('claims/:ref/verify')
  async verify(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.verifyClaim(actor, ref) };
  }

  @Post('claims/:ref/reject')
  async reject(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: RejectClaimDto,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.rejectClaim(actor, ref, dto) };
  }

  @Post('claims/:ref/handover')
  async handover(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: HandoverDto,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.handover(actor, ref, dto) };
  }
}

/** Provider members log items found at their business (api.md section 5). */
@ApiTags('provider')
@Controller('provider/lost-found')
@Roles('PROVIDER', 'ADMIN')
export class ProviderLostFoundController {
  constructor(private readonly service: LostFoundService) {}

  @Get()
  async list(@CurrentActor() actor: Actor): Promise<{ data: LostFoundStaffRowDto[] }> {
    return { data: await this.service.providerList(actor) };
  }

  @Post()
  @Idempotent()
  async log(
    @CurrentActor() actor: Actor,
    @Body() dto: LogFoundItemDto,
  ): Promise<{ data: LostFoundStaffRowDto }> {
    return { data: await this.service.logFoundByProvider(actor, dto) };
  }
}

/** Admin oversight across every destination (api.md section 7). */
@ApiTags('admin')
@Controller('admin/lost-found')
@Roles('ADMIN')
export class AdminLostFoundController {
  constructor(private readonly service: LostFoundService) {}

  @Get()
  async list(
    @CurrentActor() actor: Actor,
    @Query() query: StaffListQueryDto,
  ): Promise<{ data: LostFoundStaffRowDto[] }> {
    return { data: await this.service.staffList(actor, query) };
  }

  @Get(':ref')
  async detail(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: LostFoundStaffItemDto }> {
    return { data: await this.service.staffDetail(actor, ref) };
  }
}

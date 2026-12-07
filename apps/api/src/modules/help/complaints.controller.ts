import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  ComplaintOwnDto,
  ComplaintOwnSummaryDto,
  ComplaintStaffDto,
  ComplaintStaffRowDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import { ComplaintsService } from './complaints.service';
import {
  AssignComplaintDto,
  ComplaintNoteDto,
  ComplaintStaffQueryDto,
  CreateComplaintDto,
  EscalateComplaintDto,
  ReopenComplaintDto,
  ResolveComplaintDto,
} from './dto/complaints.dto';

/** Visitors: file, follow and reopen their own complaints (api.md section 4). */
@ApiTags('complaints')
@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly service: ComplaintsService) {}

  @Post()
  @Idempotent()
  async create(
    @CurrentActor() actor: Actor,
    @Body() dto: CreateComplaintDto,
  ): Promise<{ data: ComplaintOwnDto }> {
    return { data: await this.service.create(actor, dto) };
  }

  @Get('me')
  async mine(@CurrentActor() actor: Actor): Promise<{ data: ComplaintOwnSummaryDto[] }> {
    return { data: await this.service.mine(actor) };
  }

  @Get(':ref')
  async detail(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: ComplaintOwnDto }> {
    return { data: await this.service.detail(actor, ref) };
  }

  @Post(':ref/reopen')
  async reopen(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: ReopenComplaintDto,
  ): Promise<{ data: ComplaintOwnDto }> {
    return { data: await this.service.reopen(actor, ref, dto) };
  }
}

/** Spot desk queue (api.md section 6), scoped by desk assignment. */
@ApiTags('desk')
@Controller('desk/complaints')
@Roles('DESK', 'ADMIN')
export class DeskComplaintsController {
  constructor(private readonly service: ComplaintsService) {}

  @Get()
  async list(
    @CurrentActor() actor: Actor,
    @Query() query: ComplaintStaffQueryDto,
  ): Promise<{ data: ComplaintStaffRowDto[] }> {
    return { data: await this.service.staffList(actor, { ...query, assigned: undefined }) };
  }

  @Get(':ref')
  async detail(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.staffDetail(actor, ref) };
  }

  @Post(':ref/acknowledge')
  async acknowledge(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.acknowledge(actor, ref) };
  }

  @Post(':ref/note')
  async note(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: ComplaintNoteDto,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.note(actor, ref, dto) };
  }

  @Post(':ref/escalate')
  async escalate(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: EscalateComplaintDto,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.escalate(actor, ref, dto) };
  }

  @Post(':ref/resolve')
  async resolve(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: ResolveComplaintDto,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.resolve(actor, ref, dto) };
  }
}

/** Admin oversight across every destination (api.md section 7). */
@ApiTags('admin')
@Controller('admin/complaints')
@Roles('ADMIN')
export class AdminComplaintsController {
  constructor(private readonly service: ComplaintsService) {}

  @Get()
  async list(
    @CurrentActor() actor: Actor,
    @Query() query: ComplaintStaffQueryDto,
  ): Promise<{ data: ComplaintStaffRowDto[] }> {
    return { data: await this.service.staffList(actor, query) };
  }

  @Get(':ref')
  async detail(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.staffDetail(actor, ref) };
  }

  @Post(':ref/assign')
  async assign(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: AssignComplaintDto,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.assign(actor, ref, dto) };
  }

  @Post(':ref/note')
  async note(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: ComplaintNoteDto,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.note(actor, ref, dto) };
  }

  @Post(':ref/resolve')
  async resolve(
    @CurrentActor() actor: Actor,
    @Param('ref') ref: string,
    @Body() dto: ResolveComplaintDto,
  ): Promise<{ data: ComplaintStaffDto }> {
    return { data: await this.service.resolve(actor, ref, dto) };
  }
}

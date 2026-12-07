import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  AdminResetPasswordResponse,
  AdminUserDto,
  AuditEventPageDto,
  PlatformSettingDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { Roles } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { AdminPlatformService } from './admin-platform.service';
import {
  AdminUserQueryDto,
  AuditEventQueryDto,
  UpdatePlatformSettingsDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
  UpsertDeskAssignmentDto,
} from './dto/portals.dto';

@ApiTags('admin-platform')
@Controller('admin')
@Roles('ADMIN')
export class AdminPlatformController {
  constructor(private readonly service: AdminPlatformService) {}

  @Get('users')
  async listUsers(@Query() query: AdminUserQueryDto): Promise<{ data: AdminUserDto[] }> {
    return { data: await this.service.listUsers(query) };
  }

  @Patch('users/:id/role')
  async updateUserRole(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminUserDto }> {
    return { data: await this.service.updateUserRole(actor, id, dto, requestId) };
  }

  @Patch('users/:id/status')
  async updateUserStatus(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminUserDto }> {
    return { data: await this.service.updateUserStatus(actor, id, dto, requestId) };
  }

  @Post('users/:id/reset-password')
  async resetUserPassword(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminResetPasswordResponse }> {
    return { data: await this.service.resetUserPassword(actor, id, requestId) };
  }

  @Post('desk-assignments')
  async addDeskAssignment(
    @CurrentActor() actor: Actor,
    @Body() dto: UpsertDeskAssignmentDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: AdminUserDto }> {
    return { data: await this.service.addDeskAssignment(actor, dto, requestId) };
  }

  @Delete('desk-assignments/:id')
  async removeDeskAssignment(
    @CurrentActor() actor: Actor,
    @Param('id') id: string,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: { deleted: true } }> {
    return { data: await this.service.removeDeskAssignment(actor, id, requestId) };
  }

  @Get('settings')
  async listSettings(): Promise<{ data: PlatformSettingDto[] }> {
    return { data: await this.service.listSettings() };
  }

  @Patch('settings')
  async updateSettings(
    @CurrentActor() actor: Actor,
    @Body() dto: UpdatePlatformSettingsDto,
    @Headers('x-request-id') requestId?: string,
  ): Promise<{ data: PlatformSettingDto[] }> {
    return { data: await this.service.updateSettings(actor, dto, requestId) };
  }

  @Get('audit-events')
  async listAuditEvents(@Query() query: AuditEventQueryDto): Promise<{ data: AuditEventPageDto }> {
    return { data: await this.service.listAuditEvents(query) };
  }
}

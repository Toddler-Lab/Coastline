import { Injectable } from '@nestjs/common';
import type {
  AdminResetPasswordResponse,
  AdminUserDto,
  AuditEventPageDto,
  PlatformSettingDto,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { generateTemporaryPassword, hashPassword } from '../../common/auth/password.util';
import { conflict, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import type {
  AdminUserQueryDto,
  AuditEventQueryDto,
  UpdatePlatformSettingsDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
  UpsertDeskAssignmentDto,
} from './dto/portals.dto';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SETTING_BOUNDS: Record<string, { min: number; max: number }> = {
  default_commission_bps: { min: 0, max: 5000 },
  photo_deposit_percent: { min: 0, max: 100 },
  booking_hold_minutes: { min: 2, max: 120 },
  complaint_ack_hours: { min: 1, max: 72 },
  desk_open_hour: { min: 0, max: 23 },
  desk_close_hour: { min: 0, max: 24 },
  lost_found_hold_days: { min: 7, max: 365 },
};

@Injectable()
export class AdminPlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listUsers(query: AdminUserQueryDto): Promise<AdminUserDto[]> {
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { username: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const users = await this.prisma.user.findMany({
      where,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      include: {
        deskAssignments: {
          include: { destination: { select: { slug: true, name: true } } },
        },
        providerMembers: {
          include: { provider: { select: { name: true, status: true } } },
        },
      },
    });

    return users.map((u) => this.serializeUser(u));
  }

  async updateUserRole(
    actor: Actor,
    userId: string,
    dto: UpdateUserRoleDto,
    requestId?: string,
  ): Promise<AdminUserDto> {
    if (!UUID_RE.test(userId)) throw notFound('User not found.');
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) throw notFound('User not found.');
    if (existing.id === actor.id && dto.role !== 'ADMIN') {
      throw conflict('You cannot demote your own operator account.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: { role: dto.role },
        include: {
          deskAssignments: {
            include: { destination: { select: { slug: true, name: true } } },
          },
          providerMembers: {
            include: { provider: { select: { name: true, status: true } } },
          },
        },
      });
      if (existing.role !== dto.role) {
        await tx.userSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.USER_ROLE_CHANGED,
          entityType: 'User',
          entityId: userId,
          details: { before: existing.role, after: dto.role },
          requestId,
        },
        tx,
      );
      return user;
    });

    return this.serializeUser(updated);
  }

  async updateUserStatus(
    actor: Actor,
    userId: string,
    dto: UpdateUserStatusDto,
    requestId?: string,
  ): Promise<AdminUserDto> {
    if (!UUID_RE.test(userId)) throw notFound('User not found.');
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) throw notFound('User not found.');
    if (existing.id === actor.id && !dto.isActive) {
      throw conflict('You cannot deactivate your own operator account.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: { isActive: dto.isActive },
        include: {
          deskAssignments: {
            include: { destination: { select: { slug: true, name: true } } },
          },
          providerMembers: {
            include: { provider: { select: { name: true, status: true } } },
          },
        },
      });
      if (!dto.isActive) {
        await tx.userSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.USER_STATUS_CHANGED,
          entityType: 'User',
          entityId: userId,
          details: { before: existing.isActive, after: dto.isActive },
          requestId,
        },
        tx,
      );
      return user;
    });

    return this.serializeUser(updated);
  }

  async resetUserPassword(
    actor: Actor,
    userId: string,
    requestId?: string,
  ): Promise<AdminResetPasswordResponse> {
    if (!UUID_RE.test(userId)) throw notFound('User not found.');
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true },
    });
    if (!existing) throw notFound('User not found.');
    if (existing.id === actor.id) {
      throw conflict('Use Change password in your profile to update your own password.');
    }

    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: true },
      });
      await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.USER_PASSWORD_RESET,
          entityType: 'User',
          entityId: userId,
          details: { username: existing.username },
          requestId,
        },
        tx,
      );
    });

    return { userId: existing.id, username: existing.username, temporaryPassword };
  }

  async addDeskAssignment(
    actor: Actor,
    dto: UpsertDeskAssignmentDto,
    requestId?: string,
  ): Promise<AdminUserDto> {
    const [user, dest] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: dto.userId } }),
      this.prisma.destination.findUnique({ where: { id: dto.destinationId } }),
    ]);
    if (!user) throw notFound('User not found.');
    if (!dest) throw notFound('Destination not found.');

    await this.prisma.$transaction(async (tx) => {
      await tx.deskAssignment.upsert({
        where: { userId_destinationId: { userId: dto.userId, destinationId: dto.destinationId } },
        update: {},
        create: { userId: dto.userId, destinationId: dto.destinationId },
      });
      if (user.role === 'TOURIST') {
        await tx.user.update({ where: { id: dto.userId }, data: { role: 'DESK' } });
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.DESK_ASSIGNMENT_ADDED,
          entityType: 'User',
          entityId: dto.userId,
          details: { destinationSlug: dest.slug, destinationId: dest.id },
          requestId,
        },
        tx,
      );
    });

    const refreshed = await this.prisma.user.findUniqueOrThrow({
      where: { id: dto.userId },
      include: {
        deskAssignments: { include: { destination: { select: { slug: true, name: true } } } },
        providerMembers: { include: { provider: { select: { name: true, status: true } } } },
      },
    });
    return this.serializeUser(refreshed);
  }

  async removeDeskAssignment(
    actor: Actor,
    assignmentId: string,
    requestId?: string,
  ): Promise<{ deleted: true }> {
    if (!UUID_RE.test(assignmentId)) throw notFound('Desk assignment not found.');
    const existing = await this.prisma.deskAssignment.findUnique({
      where: { id: assignmentId },
      include: { destination: { select: { slug: true } } },
    });
    if (!existing) throw notFound('Desk assignment not found.');

    await this.prisma.$transaction(async (tx) => {
      await tx.deskAssignment.delete({ where: { id: assignmentId } });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.DESK_ASSIGNMENT_REMOVED,
          entityType: 'User',
          entityId: existing.userId,
          details: { destinationSlug: existing.destination.slug },
          requestId,
        },
        tx,
      );
    });

    return { deleted: true };
  }

  async listSettings(): Promise<PlatformSettingDto[]> {
    const rows = await this.prisma.setting.findMany({
      orderBy: { key: 'asc' },
      include: { updatedBy: { select: { name: true } } },
    });
    return rows.map((row) => ({
      key: row.key,
      value: row.value,
      description: row.description,
      updatedByName: row.updatedBy?.name ?? null,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async updateSettings(
    actor: Actor,
    dto: UpdatePlatformSettingsDto,
    requestId?: string,
  ): Promise<PlatformSettingDto[]> {
    for (const entry of dto.settings) {
      if (
        ['desk_open_hour', 'desk_close_hour'].includes(entry.key) &&
        (typeof entry.value !== 'number' || !Number.isInteger(entry.value))
      )
        throw unprocessable(`${entry.key} must be an integer hour.`);
      const bounds = SETTING_BOUNDS[entry.key];
      if (bounds) {
        const numeric = Number(entry.value);
        if (!Number.isFinite(numeric) || numeric < bounds.min || numeric > bounds.max) {
          throw unprocessable(`${entry.key} must be between ${bounds.min} and ${bounds.max}.`);
        }
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('coastline_platform_settings'))`;
      const rows = await tx.setting.findMany({
        where: { key: { in: ['desk_open_hour', 'desk_close_hour'] } },
      });
      const hours = new Map(rows.map((s) => [s.key, Number(s.value)]));
      for (const entry of dto.settings)
        if (entry.key === 'desk_open_hour' || entry.key === 'desk_close_hour')
          hours.set(entry.key, Number(entry.value));
      if ((hours.get('desk_open_hour') ?? 9) === (hours.get('desk_close_hour') ?? 17))
        throw unprocessable(
          'Desk opening and closing hours must differ; use 0–24 for a 24-hour desk.',
        );
      const changed: Record<string, unknown> = {};
      for (const entry of dto.settings) {
        await tx.setting.upsert({
          where: { key: entry.key },
          update: { value: entry.value as Prisma.InputJsonValue, updatedById: actor.id },
          create: {
            key: entry.key,
            value: entry.value as Prisma.InputJsonValue,
            updatedById: actor.id,
          },
        });
        changed[entry.key] = entry.value;
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.SETTINGS_UPDATED,
          entityType: 'Setting',
          entityId: 'platform',
          details: changed as Prisma.InputJsonValue,
          requestId,
        },
        tx,
      );
    });

    return this.listSettings();
  }

  async listAuditEvents(query: AuditEventQueryDto): Promise<AuditEventPageDto> {
    const take = Math.min(Math.max(query.limit ?? 30, 1), 100);
    const where: Prisma.AuditEventWhereInput = {
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.action ? { action: { startsWith: query.action, mode: 'insensitive' } } : {}),
      ...(query.actorId ? { actorUserId: query.actorId } : {}),
      ...(query.q
        ? {
            OR: [
              { action: { contains: query.q, mode: 'insensitive' } },
              { entityType: { contains: query.q, mode: 'insensitive' } },
              { entityId: { contains: query.q, mode: 'insensitive' } },
              { actor: { name: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.auditEvent.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { actor: { select: { id: true, name: true } } },
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      take: take + 1,
    });

    const hasMore = rows.length > take;
    const slice = hasMore ? rows.slice(0, take) : rows;
    return {
      items: slice.map((row) => ({
        id: row.id,
        actor: row.actor ? { id: row.actor.id, name: row.actor.name } : null,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        details: row.details,
        requestId: row.requestId,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? slice[slice.length - 1].id : null,
    };
  }

  private serializeUser(u: {
    id: string;
    username: string;
    name: string;
    email: string | null;
    phone: string | null;
    role: AdminUserDto['role'];
    isActive: boolean;
    createdAt: Date;
    deskAssignments: Array<{
      id: string;
      destinationId: string;
      destination: { slug: string; name: string };
    }>;
    providerMembers: Array<{
      id: string;
      providerId: string;
      role: AdminUserDto['providerMemberships'][number]['role'];
      provider: {
        name: string;
        status: AdminUserDto['providerMemberships'][number]['providerStatus'];
      };
    }>;
  }): AdminUserDto {
    return {
      id: u.id,
      username: u.username,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt.toISOString(),
      deskAssignments: u.deskAssignments.map((da) => ({
        id: da.id,
        destinationId: da.destinationId,
        destinationSlug: da.destination.slug,
        destinationName: da.destination.name,
      })),
      providerMemberships: u.providerMembers.map((pm) => ({
        id: pm.id,
        providerId: pm.providerId,
        providerName: pm.provider.name,
        role: pm.role,
        providerStatus: pm.provider.status,
      })),
    };
  }
}

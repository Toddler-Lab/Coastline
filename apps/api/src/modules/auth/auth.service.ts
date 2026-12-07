import { Injectable } from '@nestjs/common';
import type {
  AuthSessionResponse,
  SessionUser,
  UsernameAvailabilityResponse,
} from '@coastline/api-contracts';
import { USERNAME_REGEX } from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import {
  SESSION_ABSOLUTE_SECONDS,
  SESSION_IDLE_SECONDS,
} from '../../common/auth/auth-cookies';
import {
  generateSessionTokens,
  hashPassword,
  verifyPassword,
} from '../../common/auth/password.util';
import { conflict, unauthenticated, validation } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import { WorkspaceScopeService } from '../workspaces/workspace-scope.service';
import type { ChangePasswordDto, LoginDto, RegisterDto, UpdateProfileDto } from './auth.dto';

export interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
  requestId?: string;
  existingSessionId?: string;
}

export interface AuthSessionResult extends AuthSessionResponse {
  rawToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: WorkspaceScopeService,
    private readonly audit: AuditService,
  ) {}

  async register(dto: RegisterDto, meta: SessionMeta): Promise<AuthSessionResult> {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: dto.username },
          { email: dto.email },
          ...(dto.phone ? [{ phone: dto.phone }] : []),
        ],
      },
      select: { username: true, email: true, phone: true },
    });

    if (existing) {
      if (existing.username === dto.username) {
        throw conflict('That username is already taken.');
      }
      if (existing.email === dto.email) {
        throw conflict('An account with that email already exists.');
      }
      throw conflict('An account with that phone number already exists.');
    }

    const passwordHash = await hashPassword(dto.password);
    const { rawToken, tokenHash, csrfToken } = generateSessionTokens();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_SECONDS * 1000);
    const idleExpiresAt = new Date(now.getTime() + SESSION_IDLE_SECONDS * 1000);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: dto.username,
          name: dto.name,
          email: dto.email,
          phone: dto.phone ?? null,
          passwordHash,
          role: 'TOURIST',
          isActive: true,
        },
        select: {
          id: true,
          username: true,
          name: true,
          email: true,
          phone: true,
          mustChangePassword: true,
          role: true,
        },
      });

      if (meta.existingSessionId) {
        await tx.userSession.updateMany({
          where: { id: meta.existingSessionId, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      await tx.userSession.create({
        data: {
          userId: user.id,
          tokenHash,
          csrfToken,
          expiresAt,
          idleExpiresAt,
          lastSeenAt: now,
          userAgent: meta.userAgent?.slice(0, 250) ?? null,
          ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        },
      });

      await this.audit.record(
        {
          actorUserId: user.id,
          action: AuditActions.AUTH_REGISTERED,
          entityType: 'User',
          entityId: user.id,
          details: { username: user.username, role: user.role },
          requestId: meta.requestId,
        },
        tx,
      );

      return user;
    });

    return {
      user: await this.buildSessionUser(created),
      csrfToken,
      rawToken,
    };
  }

  async login(dto: LoginDto, meta: SessionMeta): Promise<AuthSessionResult> {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ username: dto.identifier }, { email: dto.identifier }],
      },
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        phone: true,
        passwordHash: true,
        mustChangePassword: true,
        role: true,
        isActive: true,
      },
    });

    const passwordOk = await verifyPassword(dto.password, user?.passwordHash ?? null);
    if (!user || !user.isActive || !passwordOk) {
      throw unauthenticated('Invalid username/email or password.');
    }

    const { rawToken, tokenHash, csrfToken } = generateSessionTokens();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_SECONDS * 1000);
    const idleExpiresAt = new Date(now.getTime() + SESSION_IDLE_SECONDS * 1000);

    await this.prisma.$transaction(async (tx) => {
      if (meta.existingSessionId) {
        await tx.userSession.updateMany({
          where: { id: meta.existingSessionId, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      await tx.userSession.create({
        data: {
          userId: user.id,
          tokenHash,
          csrfToken,
          expiresAt,
          idleExpiresAt,
          lastSeenAt: now,
          userAgent: meta.userAgent?.slice(0, 250) ?? null,
          ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        },
      });

      await this.audit.record(
        {
          actorUserId: user.id,
          action: AuditActions.AUTH_SIGNED_IN,
          entityType: 'User',
          entityId: user.id,
          details: { username: user.username },
          requestId: meta.requestId,
        },
        tx,
      );
    });

    return {
      user: await this.buildSessionUser(user),
      csrfToken,
      rawToken,
    };
  }

  async logout(actor: Actor, sessionId?: string, requestId?: string): Promise<void> {
    if (sessionId) {
      await this.prisma.userSession.updateMany({
        where: { id: sessionId, userId: actor.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.audit.record({
      actorUserId: actor.id,
      action: AuditActions.AUTH_SIGNED_OUT,
      entityType: 'User',
      entityId: actor.id,
      details: { scope: 'single' },
      requestId,
    });
  }

  async logoutAll(actor: Actor, requestId?: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { userId: actor.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.record({
      actorUserId: actor.id,
      action: AuditActions.AUTH_SIGNED_OUT,
      entityType: 'User',
      entityId: actor.id,
      details: { scope: 'all' },
      requestId,
    });
  }

  async me(actor: Actor, csrfToken = ''): Promise<AuthSessionResponse> {
    const user = await this.buildSessionUser({
      id: actor.id,
      username: actor.username,
      name: actor.name,
      email: actor.email,
      phone: actor.phone ?? null,
      mustChangePassword: actor.mustChangePassword ?? false,
      role: actor.role,
    });
    return { user, csrfToken };
  }

  async checkUsernameAvailable(raw: string): Promise<UsernameAvailabilityResponse> {
    const username = raw.trim().toLowerCase();
    if (!USERNAME_REGEX.test(username)) {
      throw validation(
        'Username must be 3-30 lowercase letters, numbers, dots, underscores, or hyphens.',
      );
    }
    const count = await this.prisma.user.count({ where: { username } });
    return { username, available: count === 0 };
  }

  async updateProfile(actor: Actor, dto: UpdateProfileDto): Promise<SessionUser> {
    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.email !== undefined) {
      const taken = await this.prisma.user.findFirst({
        where: { email: dto.email, id: { not: actor.id } },
        select: { id: true },
      });
      if (taken) throw conflict('An account with that email already exists.');
      data.email = dto.email;
    }
    if (dto.phone !== undefined) {
      if (dto.phone !== null) {
        const taken = await this.prisma.user.findFirst({
          where: { phone: dto.phone, id: { not: actor.id } },
          select: { id: true },
        });
        if (taken) throw conflict('An account with that phone number already exists.');
      }
      data.phone = dto.phone;
    }

    const updated = await this.prisma.user.update({
      where: { id: actor.id },
      data,
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        phone: true,
        mustChangePassword: true,
        role: true,
      },
    });

    return this.buildSessionUser(updated);
  }

  async changePassword(
    actor: Actor,
    dto: ChangePasswordDto,
    meta: SessionMeta,
  ): Promise<AuthSessionResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: actor.id },
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        phone: true,
        passwordHash: true,
        role: true,
      },
    });
    if (!user) throw unauthenticated('Sign in to continue.');

    if (user.passwordHash) {
      const ok = await verifyPassword(dto.currentPassword, user.passwordHash);
      if (!ok) {
        throw unauthenticated('Current password is incorrect.');
      }
    }

    const nextHash = await hashPassword(dto.newPassword);
    const { rawToken, tokenHash, csrfToken } = generateSessionTokens();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_SECONDS * 1000);
    const idleExpiresAt = new Date(now.getTime() + SESSION_IDLE_SECONDS * 1000);

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextUser = await tx.user.update({
        where: { id: actor.id },
        data: { passwordHash: nextHash, mustChangePassword: false },
        select: {
          id: true,
          username: true,
          name: true,
          email: true,
          phone: true,
          mustChangePassword: true,
          role: true,
        },
      });

      await tx.userSession.updateMany({
        where: { userId: actor.id, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.userSession.create({
        data: {
          userId: actor.id,
          tokenHash,
          csrfToken,
          expiresAt,
          idleExpiresAt,
          lastSeenAt: now,
          userAgent: meta.userAgent?.slice(0, 250) ?? null,
          ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.AUTH_PASSWORD_CHANGED,
          entityType: 'User',
          entityId: actor.id,
          details: { username: nextUser.username },
          requestId: meta.requestId,
        },
        tx,
      );

      return nextUser;
    });

    return {
      user: await this.buildSessionUser(updated),
      csrfToken,
      rawToken,
    };
  }

  private async buildSessionUser(user: {
    id: string;
    username: string;
    name: string;
    email: string | null;
    phone: string | null;
    mustChangePassword: boolean;
    role: Actor['role'];
  }): Promise<SessionUser> {
    const [providers, deskDestinations] = await Promise.all([
      user.role === 'PROVIDER' ? this.scope.memberships(user.id) : Promise.resolve([]),
      user.role === 'DESK' ? this.scope.deskDestinationSlugs(user.id) : Promise.resolve([]),
    ]);
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      phone: user.phone,
      mustChangePassword: user.mustChangePassword,
      role: user.role,
      providers,
      deskDestinations,
    };
  }
}

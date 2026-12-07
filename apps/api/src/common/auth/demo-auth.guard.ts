import { timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ALLOW_ANONYMOUS } from './auth.decorators';
import { forbidden, unauthenticated } from '../errors/api-errors';
import type { Actor } from './actor';
import { parseCookies, SESSION_COOKIE, SESSION_IDLE_SECONDS } from './auth-cookies';
import { hashSessionToken } from './password.util';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const IDLE_TOUCH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Global authentication & CSRF guard.
 *
 * Resolves `request.actor` from either:
 * 1. An HttpOnly `coastline_session` cookie (with CSRF validation on writes), or
 * 2. The `x-demo-user-id` header when `DEMO_AUTH_ENABLED=true` outside production.
 */
@Injectable()
export class DemoAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const anonymous = this.reflector.getAllAndOverride<boolean>(ALLOW_ANONYMOUS, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<Request>();

    const cookies = parseCookies(request.header('cookie'));
    const rawSessionToken = cookies[SESSION_COOKIE];

    if (rawSessionToken) {
      const resolved = await this.authenticateSession(request, rawSessionToken);
      if (resolved) {
        return true;
      }
      if (anonymous) {
        return true;
      }
      throw unauthenticated('Sign in to continue.');
    }

    if (this.demoEnabled()) {
      const userId = request.header('x-demo-user-id');
      if (userId) {
        if (!UUID_PATTERN.test(userId)) {
          throw unauthenticated('Sign in to continue.');
        }

        const user = await this.prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            username: true,
            name: true,
            email: true,
            phone: true,
            mustChangePassword: true,
            role: true,
            isActive: true,
          },
        });

        if (!user || !user.isActive) {
          throw unauthenticated('Sign in to continue.');
        }

        const actor: Actor = {
          id: user.id,
          username: user.username,
          name: user.name,
          email: user.email,
          phone: user.phone,
          mustChangePassword: user.mustChangePassword,
          role: user.role,
        };
        request.actor = actor;
        request.authMethod = 'demo';
        return true;
      }
    }

    if (anonymous) {
      return true;
    }
    throw unauthenticated('Sign in to continue.');
  }

  private async authenticateSession(request: Request, rawToken: string): Promise<boolean> {
    const tokenHash = hashSessionToken(rawToken);
    const session = await this.prisma.userSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            email: true,
            phone: true,
            mustChangePassword: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    const now = new Date();
    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= now ||
      session.idleExpiresAt <= now ||
      !session.user.isActive
    ) {
      return false;
    }

    const method = (request.method ?? 'GET').toUpperCase();
    if (MUTATING_METHODS.has(method)) {
      const headerCsrf = request.header('x-csrf-token') ?? '';
      if (!this.csrfMatches(headerCsrf, session.csrfToken)) {
        throw forbidden('Invalid or missing CSRF token.');
      }
    }

    if (now.getTime() - session.lastSeenAt.getTime() > IDLE_TOUCH_INTERVAL_MS) {
      const nextIdle = new Date(
        Math.min(session.expiresAt.getTime(), now.getTime() + SESSION_IDLE_SECONDS * 1000),
      );
      await this.prisma.userSession.update({
        where: { id: session.id },
        data: { lastSeenAt: now, idleExpiresAt: nextIdle },
      });
    }

    request.actor = {
      id: session.user.id,
      username: session.user.username,
      name: session.user.name,
      email: session.user.email,
      phone: session.user.phone,
      mustChangePassword: session.user.mustChangePassword,
      role: session.user.role,
    };
    request.sessionId = session.id;
    request.csrfToken = session.csrfToken;
    request.authMethod = 'session';
    return true;
  }

  private csrfMatches(provided: string, expected: string): boolean {
    if (!provided || !expected) return false;
    const a = Buffer.from(provided, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  private demoEnabled(): boolean {
    const value = this.config.get<boolean | string>('DEMO_AUTH_ENABLED');
    if (typeof value === 'boolean') {
      return value;
    }
    const normalized = (value ?? 'true').toString().trim().toLowerCase();
    return normalized === 'true' || normalized === '1';
  }
}

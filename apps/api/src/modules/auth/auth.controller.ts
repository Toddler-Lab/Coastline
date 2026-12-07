import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import type {
  ApiEnvelope,
  AuthSessionResponse,
  SessionUser,
  UsernameAvailabilityResponse,
} from '@coastline/api-contracts';
import type { Request, Response } from 'express';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { clearAuthCookies, setAuthCookies } from '../../common/auth/auth-cookies';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { ChangePasswordDto, LoginDto, RegisterDto, UpdateProfileDto } from './auth.dto';
import { AuthService } from './auth.service';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const ONE_MINUTE_MS = 60 * 1000;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly service: AuthService,
    private readonly rateLimit: AuthRateLimitService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @AllowAnonymous()
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-request-id') requestId?: string,
  ): Promise<ApiEnvelope<AuthSessionResponse>> {
    const ip = this.clientIp(req);
    this.rateLimit.consume(`register:ip:${ip}`, 10, FIFTEEN_MINUTES_MS);

    const result = await this.service.register(dto, {
      userAgent: req.header('user-agent'),
      ipAddress: ip,
      requestId,
      existingSessionId: req.sessionId,
    });
    setAuthCookies(res, result.rawToken, result.csrfToken, this.isSecureCookie(req));
    return { data: { user: result.user, csrfToken: result.csrfToken } };
  }

  @Post('login')
  @AllowAnonymous()
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-request-id') requestId?: string,
  ): Promise<ApiEnvelope<AuthSessionResponse>> {
    const ip = this.clientIp(req);
    this.rateLimit.consume(`login:ip:${ip}`, 20, FIFTEEN_MINUTES_MS);
    this.rateLimit.consume(`login:id:${ip}:${dto.identifier}`, 10, FIFTEEN_MINUTES_MS);

    const result = await this.service.login(dto, {
      userAgent: req.header('user-agent'),
      ipAddress: ip,
      requestId,
      existingSessionId: req.sessionId,
    });
    setAuthCookies(res, result.rawToken, result.csrfToken, this.isSecureCookie(req));
    return { data: { user: result.user, csrfToken: result.csrfToken } };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(
    @CurrentActor() actor: Actor,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-request-id') requestId?: string,
  ): Promise<ApiEnvelope<{ signedOut: boolean }>> {
    await this.service.logout(actor, req.sessionId, requestId);
    clearAuthCookies(res, this.isSecureCookie(req));
    return { data: { signedOut: true } };
  }

  @Post('logout-all')
  @HttpCode(200)
  async logoutAll(
    @CurrentActor() actor: Actor,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-request-id') requestId?: string,
  ): Promise<ApiEnvelope<{ signedOut: boolean }>> {
    await this.service.logoutAll(actor, requestId);
    clearAuthCookies(res, this.isSecureCookie(req));
    return { data: { signedOut: true } };
  }

  @Get('me')
  async me(
    @CurrentActor() actor: Actor,
    @Req() req: Request,
  ): Promise<ApiEnvelope<AuthSessionResponse>> {
    return { data: await this.service.me(actor, req.csrfToken ?? '') };
  }

  @Get('username-available')
  @AllowAnonymous()
  async usernameAvailable(
    @Query('username') username = '',
    @Req() req: Request,
  ): Promise<ApiEnvelope<UsernameAvailabilityResponse>> {
    this.rateLimit.consume(`username:ip:${this.clientIp(req)}`, 40, ONE_MINUTE_MS);
    return { data: await this.service.checkUsernameAvailable(username) };
  }

  @Patch('profile')
  async updateProfile(
    @CurrentActor() actor: Actor,
    @Body() dto: UpdateProfileDto,
  ): Promise<ApiEnvelope<SessionUser>> {
    return { data: await this.service.updateProfile(actor, dto) };
  }

  @Post('change-password')
  @HttpCode(200)
  async changePassword(
    @CurrentActor() actor: Actor,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-request-id') requestId?: string,
  ): Promise<ApiEnvelope<AuthSessionResponse>> {
    const result = await this.service.changePassword(actor, dto, {
      userAgent: req.header('user-agent'),
      ipAddress: this.clientIp(req),
      requestId,
      existingSessionId: req.sessionId,
    });
    setAuthCookies(res, result.rawToken, result.csrfToken, this.isSecureCookie(req));
    return { data: { user: result.user, csrfToken: result.csrfToken } };
  }

  private clientIp(req: Request): string {
    return req.ip || req.socket?.remoteAddress || 'unknown';
  }

  private isSecureCookie(req: Request): boolean {
    const isProd =
      this.config.get<string>('NODE_ENV') === 'production' ||
      this.config.get<string>('APP_ENV') === 'production';
    return isProd && req.secure;
  }
}

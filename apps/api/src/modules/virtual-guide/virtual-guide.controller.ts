import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type {
  VirtualGuideChatResponse,
  VirtualGuideStatusResponse,
} from '@coastline/api-contracts';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { rateLimited } from '../../common/errors/api-errors';
import { VirtualGuideChatDto } from './dto/virtual-guide.dto';
import { VirtualGuideRateLimitService } from './virtual-guide-rate-limit.service';
import { VirtualGuideService } from './virtual-guide.service';

@ApiTags('virtual-guide')
@Controller('virtual-guide')
export class VirtualGuideController {
  constructor(
    private readonly service: VirtualGuideService,
    private readonly rateLimiter: VirtualGuideRateLimitService,
  ) {}

  @AllowAnonymous()
  @Get('status')
  getStatus(): { data: VirtualGuideStatusResponse } {
    return { data: this.service.getStatus() };
  }

  @AllowAnonymous()
  @Post('chat')
  async chat(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: VirtualGuideChatDto,
  ): Promise<{ data: VirtualGuideChatResponse }> {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const check = this.rateLimiter.checkIpLimit(ip);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSeconds));
      throw rateLimited('Too many guide messages. Please wait a moment before asking again.');
    }

    return { data: await this.service.chat(dto) };
  }
}

import { Module } from '@nestjs/common';
import { GeminiChatProvider } from './gemini-chat.provider';
import { VirtualGuideContextService } from './virtual-guide-context.service';
import { VirtualGuideController } from './virtual-guide.controller';
import { VirtualGuideRateLimitService } from './virtual-guide-rate-limit.service';
import { VirtualGuideService } from './virtual-guide.service';

@Module({
  controllers: [VirtualGuideController],
  providers: [
    VirtualGuideContextService,
    GeminiChatProvider,
    VirtualGuideRateLimitService,
    VirtualGuideService,
  ],
  exports: [VirtualGuideService],
})
export class VirtualGuideModule {}

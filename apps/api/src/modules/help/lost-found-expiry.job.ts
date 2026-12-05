import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { LostFoundService } from './lost-found.service';

const INTERVAL_MS = 15 * 60 * 1000;

/**
 * In-process expiry sweep (architecture.md "Jobs"). The sweep is idempotent,
 * so several API instances running it at once only repeat no-op updates. Off
 * under tests, which call `LostFoundService.expireDue` directly.
 */
@Injectable()
export class LostFoundExpiryJob implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(LostFoundExpiryJob.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly service: LostFoundService) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.run(), INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async run(): Promise<void> {
    try {
      const result = await this.service.expireDue();
      if (result.expired + result.closed > 0) {
        this.logger.log(
          `Lost and found expiry: ${result.expired} expired, ${result.closed} closed`,
        );
      }
    } catch (error) {
      this.logger.error(`Lost and found expiry failed: ${(error as Error).message}`);
    }
  }
}

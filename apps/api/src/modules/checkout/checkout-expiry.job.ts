import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { CheckoutSessionService } from './checkout-session.service';

const INTERVAL_MS = 60 * 1000;

/**
 * Releases unpaid checkout holds every minute (architecture.md "Jobs"). Each
 * release is a conditional update, so several API instances sweeping at once
 * release a hold only once. Off under tests, which call `expireHolds` directly.
 */
@Injectable()
export class CheckoutExpiryJob implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(CheckoutExpiryJob.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly sessions: CheckoutSessionService) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.run(), INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.sessions.expireHolds();
    } catch (error) {
      this.logger.error(`Checkout expiry failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}

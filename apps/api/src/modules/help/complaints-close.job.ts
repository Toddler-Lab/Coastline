import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ComplaintsService } from './complaints.service';

const INTERVAL_MS = 15 * 60 * 1000;

/**
 * Closes resolved complaints once the 7-day reopen window has passed. The
 * sweep is idempotent, so several API instances running it at once only
 * repeat no-op updates. Off under tests, which call `closeDue` directly.
 */
@Injectable()
export class ComplaintsCloseJob implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ComplaintsCloseJob.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly service: ComplaintsService) {}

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
      const { closed } = await this.service.closeDue();
      if (closed > 0) this.logger.log(`Complaints: ${closed} closed after the reopen window`);
    } catch (error) {
      this.logger.error(`Complaint close sweep failed: ${(error as Error).message}`);
    }
  }
}

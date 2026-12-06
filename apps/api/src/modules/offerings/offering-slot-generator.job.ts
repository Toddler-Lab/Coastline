import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { OfferingSlotGeneratorService } from './offering-slot-generator.service';

const INTERVAL_MS = 6 * 60 * 60 * 1000;

/**
 * Generates forward offering slots on startup and every 6 hours. Disabled under
 * tests, which invoke `OfferingSlotGeneratorService.generateSlots` directly.
 */
@Injectable()
export class OfferingSlotGeneratorJob implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(OfferingSlotGeneratorJob.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly generator: OfferingSlotGeneratorService) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return;
    void this.run();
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
      const created = await this.generator.generateSlots();
      if (created > 0) {
        this.logger.log(`Generated ${created} offering slot(s)`);
      }
    } catch (error) {
      this.logger.error(`Offering slot generation failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}

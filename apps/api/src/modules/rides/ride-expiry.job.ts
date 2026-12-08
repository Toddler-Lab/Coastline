import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { RidesService } from './rides.service';
@Injectable()
export class RideExpiryJob implements OnApplicationBootstrap, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private readonly logger = new Logger(RideExpiryJob.name);
  constructor(private readonly rides: RidesService) {}
  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.run(), 60000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async run() {
    if (this.running) return;
    this.running = true;
    try {
      await this.rides.sweepTimeouts();
    } catch {
      this.logger.error('Ride timeout sweep failed; retrying next minute.');
    } finally {
      this.running = false;
    }
  }
}

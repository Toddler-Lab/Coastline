import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { TourPlannerService } from './tour-planner.service';
@Injectable()
export class SharedRouteExpiryJob implements OnApplicationBootstrap, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private readonly logger = new Logger(SharedRouteExpiryJob.name);
  constructor(private readonly planner: TourPlannerService) {}
  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    void this.run();
    this.timer = setInterval(() => void this.run(), 15 * 60 * 1000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async run() {
    if (this.running) return;
    this.running = true;
    try {
      await this.planner.purgeExpiredRoutes();
    } catch {
      this.logger.error('Shared route expiry failed; retrying next sweep.');
    } finally {
      this.running = false;
    }
  }
}

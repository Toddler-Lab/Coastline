import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const WINDOW_MS = 60_000;
const MAX_TRACKED_IPS = 5000;

@Injectable()
export class VirtualGuideRateLimitService {
  private readonly ipRequests = new Map<string, number[]>();
  private dailyCounter = { dateKey: '', count: 0 };

  constructor(private readonly config: ConfigService) {}

  reset(): void {
    this.ipRequests.clear();
    this.dailyCounter = { dateKey: '', count: 0 };
  }

  checkIpLimit(ip: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const maxPerMin = this.config.get<number>('VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN') ?? 12;
    const normalizedIp = ip.trim() || 'unknown';

    if (!this.ipRequests.has(normalizedIp) && this.ipRequests.size >= MAX_TRACKED_IPS) {
      const oldestKey = this.ipRequests.keys().next().value;
      if (oldestKey !== undefined) {
        this.ipRequests.delete(oldestKey);
      }
    }

    const recent = (this.ipRequests.get(normalizedIp) ?? []).filter((ts) => now - ts < WINDOW_MS);
    if (recent.length >= maxPerMin) {
      const oldestTs = recent[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestTs + WINDOW_MS - now) / 1000));
      this.ipRequests.set(normalizedIp, recent);
      return { allowed: false, retryAfterSeconds };
    }

    recent.push(now);
    this.ipRequests.set(normalizedIp, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  tryConsumeDailyAiBudget(now = new Date()): boolean {
    const budget = this.config.get<number>('VIRTUAL_GUIDE_DAILY_AI_BUDGET') ?? 250;
    const dateKey = now.toISOString().slice(0, 10);
    if (this.dailyCounter.dateKey !== dateKey) {
      this.dailyCounter = { dateKey, count: 0 };
    }
    if (this.dailyCounter.count >= budget) {
      return false;
    }
    this.dailyCounter.count += 1;
    return true;
  }
}

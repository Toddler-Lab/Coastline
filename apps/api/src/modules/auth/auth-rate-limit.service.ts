import { Injectable } from '@nestjs/common';
import { rateLimited } from '../../common/errors/api-errors';

interface Bucket {
  timestamps: number[];
}

@Injectable()
export class AuthRateLimitService {
  private readonly buckets = new Map<string, Bucket>();

  consume(key: string, maxRequests: number, windowMs: number): void {
    const now = Date.now();
    const cutoff = now - windowMs;
    const bucket = this.buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= maxRequests) {
      this.buckets.set(key, bucket);
      throw rateLimited('Too many authentication attempts. Please try again in a few minutes.');
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);

    // Opportunistic cleanup to keep memory bounded.
    if (this.buckets.size > 5000) {
      for (const [k, b] of this.buckets.entries()) {
        if (b.timestamps.every((ts) => ts <= cutoff)) {
          this.buckets.delete(k);
        }
      }
    }
  }

  reset(): void {
    this.buckets.clear();
  }
}

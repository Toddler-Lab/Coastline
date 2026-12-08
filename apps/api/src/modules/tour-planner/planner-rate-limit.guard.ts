import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { rateLimited } from '../../common/errors/api-errors';

@Injectable()
export class PlannerRateLimitGuard implements CanActivate {
  private readonly requests = new Map<string, number[]>();
  constructor(private readonly config: ConfigService) {}
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const method = req.method.toUpperCase();
    const result = this.check(
      req.ip || req.socket.remoteAddress || 'unknown',
      method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE'
        ? 'write'
        : 'read',
    );
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
      throw rateLimited('Planner request limit reached. Please wait and retry.');
    }
    return true;
  }
  check(
    ip: string,
    kind: 'read' | 'write',
    now = Date.now(),
  ): { allowed: boolean; retryAfterSeconds: number } {
    const setting = Number(
      this.config.get(
        kind === 'read' ? 'TOUR_PLANNER_READ_LIMIT_PER_MIN' : 'TOUR_PLANNER_WRITE_LIMIT_PER_MIN',
      ),
    );
    const limit =
      Number.isInteger(setting) && setting > 0 && setting <= 300
        ? setting
        : kind === 'read'
          ? 60
          : 20;
    const key = `${kind}:${ip}`,
      cutoff = now - 60000;
    for (const [k, values] of this.requests)
      if (!values.some((v) => v > cutoff)) this.requests.delete(k);
    if (!this.requests.has(key) && this.requests.size >= 5000)
      return { allowed: false, retryAfterSeconds: 60 };
    const values = (this.requests.get(key) ?? []).filter((v) => v > cutoff);
    if (values.length >= limit)
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((values[0] + 60000 - now) / 1000)),
      };
    values.push(now);
    this.requests.set(key, values);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

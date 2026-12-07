import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { dhakaDateKey } from '../../common/time/dhaka';

const DEFAULT_HORIZON_DAYS = 14;
const HHMM_RE = /^(\d{2}):(\d{2})$/;

function addDaysToDateKey(dateKey: string, offsetDays: number): string {
  const base = new Date(`${dateKey}T00:00:00Z`);
  return new Date(base.getTime() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Materializes forward `OfferingSlot` rows from active `OfferingSchedule`s in
 * Asia/Dhaka time. Uses `createMany({ skipDuplicates: true })` so existing slots
 * (including `booked` counts and `isBlocked` flags) are never overwritten.
 */
@Injectable()
export class OfferingSlotGeneratorService {
  constructor(private readonly prisma: PrismaService) {}

  async generateSlots(
    now: Date = new Date(),
    horizonDays: number = DEFAULT_HORIZON_DAYS,
  ): Promise<number> {
    const todayKey = dhakaDateKey(now);
    const todayDate = new Date(`${todayKey}T00:00:00Z`);

    const schedules = await this.prisma.offeringSchedule.findMany({
      where: {
        isActive: true,
        validTo: { gte: todayDate },
        offering: {
          isActive: true,
          listing: { status: 'ACTIVE' },
        },
      },
      include: {
        offering: {
          select: { id: true, capacity: true, durationMinutes: true },
        },
      },
    });

    if (schedules.length === 0) return 0;

    const rows: Array<{
      offeringId: string;
      startsAt: Date;
      endsAt: Date;
      capacity: number;
      booked: number;
      isBlocked: boolean;
    }> = [];

    for (const schedule of schedules) {
      const durationMs = (schedule.offering.durationMinutes ?? 60) * 60_000;
      const validFromMs = schedule.validFrom.getTime();
      const validToMs = schedule.validTo.getTime();

      for (let offset = 0; offset < horizonDays; offset++) {
        const dayKey = addDaysToDateKey(todayKey, offset);
        const dayUtc = new Date(`${dayKey}T00:00:00Z`);
        const dayMs = dayUtc.getTime();
        if (dayMs < validFromMs || dayMs > validToMs) continue;

        const dow = dayUtc.getUTCDay();
        if (!schedule.daysOfWeek.includes(dow)) continue;

        for (const hhmm of schedule.startTimes) {
          if (!HHMM_RE.test(hhmm)) continue;
          const startsAt = new Date(`${dayKey}T${hhmm}:00+06:00`);
          if (Number.isNaN(startsAt.getTime())) continue;
          rows.push({
            offeringId: schedule.offering.id,
            startsAt,
            endsAt: new Date(startsAt.getTime() + durationMs),
            capacity: schedule.offering.capacity,
            booked: 0,
            isBlocked: false,
          });
        }
      }
    }

    if (rows.length === 0) return 0;

    const result = await this.prisma.offeringSlot.createMany({
      data: rows,
      skipDuplicates: true,
    });
    return result.count;
  }
}

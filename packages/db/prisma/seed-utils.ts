import { createHash, createHmac, scryptSync } from 'node:crypto';
import process from 'node:process';
import type { PrismaClient, User, UserRole } from '../src/index';

export const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

export function dhakaDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

export function dhakaDateOffsetKey(dayOffset: number, baseDate: Date = new Date()): string {
  const today = dhakaDateKey(baseDate);
  return new Date(Date.parse(`${today}T00:00:00.000Z`) + dayOffset * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

export function dhakaHourToUtc(dateKey: string, hour: number, minute = 0): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0) - DHAKA_OFFSET_MS);
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR_MS);
}

export function seedPasswordHash(username: string, customPassword?: string): string {
  const password = customPassword || process.env.SEED_DEMO_PASSWORD || 'Coastline123!';
  const salt = createHash('sha256')
    .update(`coastline-seed-salt:${username}`)
    .digest('hex')
    .slice(0, 32);
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export interface SeedUserInput {
  id?: string;
  username: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  password?: string;
  mustChangePassword?: boolean;
}

/**
 * Live-safe user upsert: preserves existing passwordHash on re-seed unless
 * SEED_RESET_PASSWORDS=true is explicitly set.
 */
export async function upsertSeedUser(prisma: PrismaClient, user: SeedUserInput): Promise<User> {
  const resetPasswords = process.env.SEED_RESET_PASSWORDS === 'true';
  const passwordHash = seedPasswordHash(user.username, user.password);

  if (user.id) {
    return prisma.user.upsert({
      where: { id: user.id },
      update: {
        username: user.username,
        name: user.name,
        email: user.email,
        ...(user.phone !== undefined ? { phone: user.phone } : {}),
        role: user.role,
        isActive: true,
        ...(resetPasswords ? { passwordHash } : {}),
        ...(user.mustChangePassword !== undefined
          ? { mustChangePassword: user.mustChangePassword }
          : {}),
      },
      create: {
        id: user.id,
        username: user.username,
        name: user.name,
        email: user.email,
        phone: user.phone ?? null,
        role: user.role,
        isActive: true,
        passwordHash,
        mustChangePassword: user.mustChangePassword ?? false,
      },
    });
  }

  return prisma.user.upsert({
    where: { username: user.username },
    update: {
      name: user.name,
      email: user.email,
      ...(user.phone !== undefined ? { phone: user.phone } : {}),
      role: user.role,
      isActive: true,
      ...(resetPasswords || user.password ? { passwordHash } : {}),
      ...(user.mustChangePassword !== undefined
        ? { mustChangePassword: user.mustChangePassword }
        : {}),
    },
    create: {
      username: user.username,
      name: user.name,
      email: user.email,
      phone: user.phone ?? null,
      role: user.role,
      isActive: true,
      passwordHash,
      mustChangePassword: user.mustChangePassword ?? false,
    },
  });
}

/** Same normalisation and HMAC as apps/api/src/modules/help/lost-found.rules.ts. */
export function hashLostFoundAnswer(itemId: string, answer: string): string {
  const digits = '০১২৩৪৫৬৭৮৯';
  const normalised = answer
    .normalize('NFKC')
    .replace(/[০-৯]/g, (digit) => String(digits.indexOf(digit)))
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const secret = process.env.LOST_FOUND_ANSWER_SECRET || 'coastline-dev-lost-found-answer-secret';
  return createHmac('sha256', secret).update(`${itemId}:${normalised}`).digest('hex');
}

/**
 * Recomputes derived listing, provider, and photographer ratings strictly from
 * PUBLISHED rows in `reviews` (matching migration 20261207090100_repair_seeded_ratings).
 */
export async function recomputeReviewRatings(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`
      UPDATE listings l
      SET rating_avg = COALESCE(r.avg, 0), rating_count = COALESCE(r.cnt, 0)
      FROM listings base
      LEFT JOIN (
        SELECT listing_id, ROUND(AVG(rating)::numeric, 2)::double precision AS avg, COUNT(*)::int AS cnt
        FROM reviews
        WHERE status = 'PUBLISHED' AND listing_id IS NOT NULL
        GROUP BY listing_id
      ) r ON r.listing_id = base.id
      WHERE l.id = base.id
    `);
    await tx.$executeRawUnsafe(`
      UPDATE providers p
      SET rating_avg = COALESCE(r.avg, 0), rating_count = COALESCE(r.cnt, 0)
      FROM providers base
      LEFT JOIN (
        SELECT provider_id, ROUND(AVG(rating)::numeric, 2)::double precision AS avg, COUNT(*)::int AS cnt
        FROM reviews
        WHERE status = 'PUBLISHED'
        GROUP BY provider_id
      ) r ON r.provider_id = base.id
      WHERE p.id = base.id
    `);
    await tx.$executeRawUnsafe(`
      UPDATE photographer_profiles pp
      SET rating = p.rating_avg, review_count = p.rating_count
      FROM providers p
      WHERE p.id = pp.provider_id
    `);
  });
}

/**
 * Clean-wipe + showcase dataset loader.
 *
 * Usage:
 *   pnpm db:reset-showcase -- --confirm-wipe
 *
 * Truncates all application tables in the target PostgreSQL schema (keeping
 * `_prisma_migrations` intact) and reloads the entire real Bangladesh showcase
 * dataset from packages/db/data/*.json.
 */
import process from 'node:process';
import { PrismaClient } from '../src/index';
import { seedShowcase } from './seed-showcase';

function parseTargetHost(urlStr: string | undefined): string {
  if (!urlStr) return '(DATABASE_URL unset)';
  try {
    const u = new URL(urlStr);
    return `${u.hostname}:${u.port || '5432'}${u.pathname}`;
  } catch {
    return '(unparseable DATABASE_URL)';
  }
}

async function main(): Promise<void> {
  const confirmed = process.argv.includes('--confirm-wipe');
  const target = parseTargetHost(process.env.DATABASE_URL);

  if (!confirmed) {
    console.error(
      `Refusing to wipe database "${target}" without --confirm-wipe.\n` +
        `Run: pnpm db:reset-showcase -- --confirm-wipe`,
    );
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  try {
    console.log(`[reset-showcase] Target database: ${target}`);
    console.log(
      '[reset-showcase] Truncating all application tables (preserving _prisma_migrations)...',
    );

    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename <> '_prisma_migrations'
    `;

    if (tables.length > 0) {
      const quoted = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE`);
    }

    console.log(`[reset-showcase] Cleared ${tables.length} tables. Loading showcase dataset...`);
    await seedShowcase(prisma);

    const summary = {
      destinations: await prisma.destination.count(),
      spots: await prisma.spot.count(),
      users: await prisma.user.count(),
      providers: await prisma.provider.count(),
      listings: await prisma.listing.count(),
      hotels: await prisma.hotel.count(),
      diningVenues: await prisma.diningVenue.count(),
      photographers: await prisma.photographerProfile.count(),
      reviews: await prisma.review.count(),
      orders: await prisma.order.count(),
      ledgerEntries: await prisma.ledgerEntry.count(),
      payouts: await prisma.payout.count(),
    };
    console.log('[reset-showcase] Completed cleanly:', JSON.stringify(summary));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

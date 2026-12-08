/**
 * Idempotent, live-safe database seed entrypoint.
 * Delegates to seed-showcase.ts which reads all real Bangladesh data from
 * packages/db/data/*.json without deleting existing live records.
 *
 * For a complete clean wipe + reload, run:
 *   pnpm db:reset-showcase -- --confirm-wipe
 */
import process from 'node:process';
import { PrismaClient } from '../src/index';
import { seedShowcase } from './seed-showcase';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  await seedShowcase(prisma);

  const counts = {
    destinations: await prisma.destination.count(),
    spots: await prisma.spot.count(),
    users: await prisma.user.count(),
    points: await prisma.beachPoint.count(),
    sunbeds: await prisma.sunbed.count(),
    hotels: await prisma.hotel.count(),
    venues: await prisma.diningVenue.count(),
    listings: await prisma.listing.count(),
    photographers: await prisma.photographerProfile.count(),
    reviews: await prisma.review.count(),
    orders: await prisma.order.count(),
  };
  console.log(
    `Seeded ${counts.destinations} destinations, ${counts.spots} spots, ${counts.users} users, ${counts.listings} listings (${counts.hotels} hotels, ${counts.venues} dining venues, ${counts.points} beach points / ${counts.sunbeds} sunbeds, ${counts.photographers} photographers), ${counts.reviews} reviews, ${counts.orders} orders.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

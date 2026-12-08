import { createHash } from 'node:crypto';
import type { PrismaClient, Prisma } from '@prisma/client';
import packages from './fixtures/ride-packages.json';
/** Demo catalogue only. Existing operator prices, approvals and review aggregates survive reseeding. */
export async function seedRidePackages(prisma: PrismaClient): Promise<void> {
  const owner = await prisma.user.upsert({
    where: { id: '00000000-0000-4000-8000-000000000016' },
    update: {},
    create: {
      id: '00000000-0000-4000-8000-000000000016',
      username: 'rafiq_rides',
      name: 'Rafiq Rides',
      email: 'rafiq.rides@coastline.demo',
      role: 'PROVIDER',
    },
  });
  for (const item of packages) {
    const destination = await prisma.destination.findUnique({
      where: { slug: item.destinationSlug },
    });
    if (!destination) continue;
    const digest = createHash('sha256')
      .update(item.providerName)
      .digest('hex')
      .slice(0, 8)
      .toUpperCase();
    let provider = await prisma.provider.findFirst({
      where: { name: item.providerName, destinationId: destination.id },
    });
    if (!provider)
      provider = await prisma.provider.create({
        data: {
          publicId: `PRV-RIDE-${digest}`,
          name: item.providerName,
          destinationId: destination.id,
          status: 'APPROVED',
        },
      });
    await prisma.providerMember.upsert({
      where: { providerId_userId: { providerId: provider.id, userId: owner.id } },
      update: {},
      create: { providerId: provider.id, userId: owner.id, role: 'OWNER' },
    });
    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId: provider.id, listingType: 'RIDE' } },
      update: {},
      create: { providerId: provider.id, listingType: 'RIDE', status: 'APPROVED' },
    });
    const spot = await prisma.spot.findFirst({
      where: { destinationId: destination.id, name: item.spotName, isActive: true },
    });
    const {
      id,
      slug,
      title,
      titleBn,
      destinationSlug,
      destinationName,
      spotName,
      providerName,
      fareMinor,
      image,
      ...attributes
    } = item;
    const listing = await prisma.listing.upsert({
      where: { slug },
      update: {},
      create: {
        publicId: `RPKG-${createHash('sha256').update(slug).digest('hex').slice(0, 8).toUpperCase()}`,
        slug,
        providerId: provider.id,
        destinationId: destination.id,
        spotId: spot?.id ?? null,
        type: 'RIDE',
        bookingMode: 'TIME_SLOT',
        status: 'ACTIVE',
        title,
        titleBn,
        summary: item.routeOrigin + ' → ' + item.routeDestination,
        description: item.safetyNote,
        fromPriceMinor: fareMinor,
        currency: 'BDT',
        attributes: {
          ...attributes,
          driverAvailable: item.withDriver || item.selfDriveAvailable,
          ridePackage: true,
        } as Prisma.InputJsonValue,
        publishedAt: new Date(),
      },
    });
    if ((await prisma.listingMedia.count({ where: { listingId: listing.id } })) === 0)
      await prisma.listingMedia.create({
        data: { listingId: listing.id, url: image, sortOrder: 0, alt: title },
      });
  }
}

import { createHash, scryptSync } from 'node:crypto';
import type { PrismaClient } from '../src/index';
import { COXS_BAZAR_ID } from './seed-places';

const DINING_PROVIDER_ID = '50000000-0000-4000-8000-000000000001';
// ...002 to ...005 belong to the photographer providers in seed-photographers.ts.
const STAY_PROVIDER_ID = '50000000-0000-4000-8000-000000000006';
const SUNBED_PROVIDER_ID = '50000000-0000-4000-8000-000000000007';
/**
 * Rafi's and Nila's photographer providers. Seeds before this fix upserted the stay and sunbed
 * providers onto these ids, renaming them and adding the stay and sunbed owners as members.
 */
const COLLIDED_PHOTOGRAPHER_PROVIDER_IDS = [
  '50000000-0000-4000-8000-000000000002',
  '50000000-0000-4000-8000-000000000003',
];
const OFFERINGS_OWNER_USER_ID = '00000000-0000-4000-8000-000000000012';
const APPLICANT_USER_ID = '00000000-0000-4000-8000-000000000013';
const STAY_OWNER_USER_ID = '00000000-0000-4000-8000-000000000014';
const SUNBED_OWNER_USER_ID = '00000000-0000-4000-8000-000000000015';
const RIDE_OWNER_USER_ID = '00000000-0000-4000-8000-000000000016';
const PENDING_PROVIDER_ID = '50000000-0000-4000-8000-000000000099';

/**
 * Ensures every seeded Hotel, DiningVenue, BeachPoint, PhotographerProfile, and
 * generic Offering is linked to a canonical Provider + ProviderServiceType +
 * Listing, and populates realistic single-vertical provider personas and pending
 * review items so /admin, /provider, and /desk are immediately demonstrable.
 */
function seedPasswordHash(username: string): string {
  const salt = createHash('sha256')
    .update(`coastline-seed-salt:${username}`)
    .digest('hex')
    .slice(0, 32);
  const derived = scryptSync('Coastline123!', salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export async function syncEngineListingsAndProviders(prisma: PrismaClient): Promise<void> {
  // 1. Seed distinct single-vertical provider accounts
  const extraUsers = [
    {
      id: OFFERINGS_OWNER_USER_ID,
      username: 'tarek',
      name: 'Tarek Adventures',
      email: 'tarek@coastline.demo',
      role: 'PROVIDER' as const,
    },
    {
      id: STAY_OWNER_USER_ID,
      username: 'nadia.stay',
      name: 'Nadia Resort Manager',
      email: 'nadia.stay@coastline.demo',
      role: 'PROVIDER' as const,
    },
    {
      id: SUNBED_OWNER_USER_ID,
      username: 'kamal.sunbed',
      name: 'Kamal Beach Ops',
      email: 'kamal.sunbed@coastline.demo',
      role: 'PROVIDER' as const,
    },
    {
      id: RIDE_OWNER_USER_ID,
      username: 'rafiq.rides',
      name: 'Rafiq Rides',
      email: 'rafiq.rides@coastline.demo',
      role: 'PROVIDER' as const,
    },
    {
      id: APPLICANT_USER_ID,
      username: 'farhana',
      name: 'Farhana Tea Resort',
      email: 'farhana@coastline.demo',
      role: 'PROVIDER' as const,
    },
  ];
  for (const u of extraUsers) {
    const passwordHash = seedPasswordHash(u.username);
    await prisma.user.upsert({
      where: { id: u.id },
      update: {
        username: u.username,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: true,
        passwordHash,
      },
      create: { ...u, isActive: true, passwordHash },
    });
  }

  // 1a. Sea Breeze Dining (DINING only — Karim OWNER, Shila STAFF)
  await prisma.provider.update({
    where: { id: DINING_PROVIDER_ID },
    data: {
      name: 'Sea Breeze Dining',
      nameBn: 'সি ব্রিজ ডাইনিং',
      kindSummary: 'Beachfront Dining & Seafood',
      phone: '+880 1700 000001',
      email: 'seabreeze@coastline.demo',
      about:
        'Beachfront restaurants serving fresh coastal seafood, table reservations, and delivery.',
      payoutMethodLabel: 'bKash Merchant · 01700-***001',
      verifiedAt: new Date(),
    },
  });
  await prisma.providerServiceType.deleteMany({
    where: { providerId: DINING_PROVIDER_ID, listingType: { not: 'DINING' } },
  });
  await prisma.providerServiceType.upsert({
    where: { providerId_listingType: { providerId: DINING_PROVIDER_ID, listingType: 'DINING' } },
    update: { status: 'APPROVED' },
    create: { providerId: DINING_PROVIDER_ID, listingType: 'DINING', status: 'APPROVED' },
  });

  // Repair databases seeded while the stay and sunbed providers shared the photographers' ids:
  // the stay and sunbed owners must not stay members of a photographer business, and those
  // businesses offer photography only. seedPhotographers has already restored their names.
  await prisma.providerMember.deleteMany({
    where: {
      providerId: { in: COLLIDED_PHOTOGRAPHER_PROVIDER_IDS },
      userId: { in: [STAY_OWNER_USER_ID, SUNBED_OWNER_USER_ID] },
    },
  });
  await prisma.providerServiceType.deleteMany({
    where: {
      providerId: { in: COLLIDED_PHOTOGRAPHER_PROVIDER_IDS },
      listingType: { in: ['STAY', 'SUNBED'] },
    },
  });

  // 1b. Sayeman Beach Resort (STAY only — Nadia OWNER)
  await prisma.provider.upsert({
    where: { id: STAY_PROVIDER_ID },
    update: {
      name: 'Sayeman Beach Resort',
      nameBn: 'সায়মন বিচ রিসোর্ট',
      kindSummary: 'Beachfront Hotel & Stays',
      destinationId: COXS_BAZAR_ID,
      phone: '+880 1700 000014',
      email: 'nadia.stay@coastline.demo',
      about: 'Oceanfront rooms, suites, and coastal resort stays in Cox’s Bazar.',
      payoutMethodLabel: 'City Bank · ****4110',
      status: 'APPROVED',
      verifiedAt: new Date(),
    },
    create: {
      id: STAY_PROVIDER_ID,
      publicId: 'PRV-SAYEMAN',
      name: 'Sayeman Beach Resort',
      nameBn: 'সায়মন বিচ রিসোর্ট',
      kindSummary: 'Beachfront Hotel & Stays',
      destinationId: COXS_BAZAR_ID,
      phone: '+880 1700 000014',
      email: 'nadia.stay@coastline.demo',
      about: 'Oceanfront rooms, suites, and coastal resort stays in Cox’s Bazar.',
      payoutMethodLabel: 'City Bank · ****4110',
      status: 'APPROVED',
      verifiedAt: new Date(),
    },
  });
  await prisma.providerServiceType.upsert({
    where: { providerId_listingType: { providerId: STAY_PROVIDER_ID, listingType: 'STAY' } },
    update: { status: 'APPROVED' },
    create: { providerId: STAY_PROVIDER_ID, listingType: 'STAY', status: 'APPROVED' },
  });
  await prisma.providerMember.upsert({
    where: { providerId_userId: { providerId: STAY_PROVIDER_ID, userId: STAY_OWNER_USER_ID } },
    update: { role: 'OWNER' },
    create: { providerId: STAY_PROVIDER_ID, userId: STAY_OWNER_USER_ID, role: 'OWNER' },
  });

  // 1c. Kolatoli Sunbed Operations (SUNBED only — Kamal OWNER)
  await prisma.provider.upsert({
    where: { id: SUNBED_PROVIDER_ID },
    update: {
      name: 'Kolatoli Sunbed Operations',
      nameBn: 'কলাতলী সানবেড অপারেশনস',
      kindSummary: 'Beach Sunbeds & Umbrellas',
      destinationId: COXS_BAZAR_ID,
      phone: '+880 1700 000015',
      email: 'kamal.sunbed@coastline.demo',
      about: 'Front-row beach umbrellas, shaded loungers, and hourly sunbed service at Kolatoli.',
      payoutMethodLabel: 'bKash Merchant · 01700-***015',
      status: 'APPROVED',
      verifiedAt: new Date(),
    },
    create: {
      id: SUNBED_PROVIDER_ID,
      publicId: 'PRV-KOL-SUNBED',
      name: 'Kolatoli Sunbed Operations',
      nameBn: 'কলাতলী সানবেড অপারেশনস',
      kindSummary: 'Beach Sunbeds & Umbrellas',
      destinationId: COXS_BAZAR_ID,
      phone: '+880 1700 000015',
      email: 'kamal.sunbed@coastline.demo',
      about: 'Front-row beach umbrellas, shaded loungers, and hourly sunbed service at Kolatoli.',
      payoutMethodLabel: 'bKash Merchant · 01700-***015',
      status: 'APPROVED',
      verifiedAt: new Date(),
    },
  });
  await prisma.providerServiceType.upsert({
    where: { providerId_listingType: { providerId: SUNBED_PROVIDER_ID, listingType: 'SUNBED' } },
    update: { status: 'APPROVED' },
    create: { providerId: SUNBED_PROVIDER_ID, listingType: 'SUNBED', status: 'APPROVED' },
  });
  await prisma.providerMember.upsert({
    where: { providerId_userId: { providerId: SUNBED_PROVIDER_ID, userId: SUNBED_OWNER_USER_ID } },
    update: { role: 'OWNER' },
    create: { providerId: SUNBED_PROVIDER_ID, userId: SUNBED_OWNER_USER_ID, role: 'OWNER' },
  });

  // 1d. Marine Drive Riders Co. (RIDE only — Rafiq OWNER)
  const rideProvider = await prisma.provider.findFirst({
    where: { name: 'Marine Drive Riders Co.' },
    select: { id: true },
  });
  if (rideProvider) {
    await prisma.providerMember.deleteMany({
      where: { providerId: rideProvider.id, userId: OFFERINGS_OWNER_USER_ID },
    });
    await prisma.providerMember.upsert({
      where: { providerId_userId: { providerId: rideProvider.id, userId: RIDE_OWNER_USER_ID } },
      update: { role: 'OWNER' },
      create: { providerId: rideProvider.id, userId: RIDE_OWNER_USER_ID, role: 'OWNER' },
    });
    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId: rideProvider.id, listingType: 'RIDE' } },
      update: { status: 'APPROVED' },
      create: { providerId: rideProvider.id, listingType: 'RIDE', status: 'APPROVED' },
    });
  }

  // 1e. Activities & Boats (ACTIVITY / BOAT / TOUR — Tarek OWNER)
  const offeringProviders = await prisma.provider.findMany({
    where: {
      name: {
        in: ["Bay Sky Sports Cox's", 'Kaptai Boat Guild', 'Ratargul Boatmen Cooperative'],
      },
    },
    select: { id: true },
  });
  for (const prv of offeringProviders) {
    await prisma.providerMember.upsert({
      where: { providerId_userId: { providerId: prv.id, userId: OFFERINGS_OWNER_USER_ID } },
      update: { role: 'OWNER' },
      create: { providerId: prv.id, userId: OFFERINGS_OWNER_USER_ID, role: 'OWNER' },
    });
  }

  // 2. Link Sayeman Beach Resort -> STAY_PROVIDER_ID & Kolatoli BeachPoint -> SUNBED_PROVIDER_ID,
  // and ensure every Hotel, DiningVenue, and BeachPoint has a canonical Listing + Provider.
  await prisma.hotel.updateMany({
    where: { slug: 'sayeman-beach-resort' },
    data: { providerId: STAY_PROVIDER_ID },
  });
  await prisma.beachPoint.updateMany({
    where: { code: 'KOL' },
    data: { providerId: SUNBED_PROVIDER_ID },
  });

  // 2a. Hotels -> canonical STAY listings
  const hotels = await prisma.hotel.findMany({
    include: {
      roomTypes: { where: { isActive: true }, select: { basePriceMinor: true } },
    },
  });
  for (const hotel of hotels) {
    let providerId = hotel.providerId;
    if (!providerId) {
      const publicId = `PRV-HTL-${hotel.slug
        .slice(0, 8)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')}`;
      const existing = await prisma.provider.findFirst({
        where: { OR: [{ publicId }, { name: hotel.name, destinationId: hotel.destinationId }] },
      });
      const provider =
        existing ??
        (await prisma.provider.create({
          data: {
            publicId,
            name: hotel.name,
            nameBn: hotel.banglaName,
            kindSummary: 'Stay & Resort',
            destinationId: hotel.destinationId,
            phone: hotel.phone,
            email: hotel.email,
            status: 'APPROVED',
            verifiedAt: new Date(),
          },
        }));
      providerId = provider.id;
      await prisma.hotel.update({ where: { id: hotel.id }, data: { providerId } });
    }

    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId, listingType: 'STAY' } },
      update: { status: 'APPROVED' },
      create: { providerId, listingType: 'STAY', status: 'APPROVED' },
    });

    const minPrice =
      hotel.roomTypes.length > 0
        ? Math.min(...hotel.roomTypes.map((rt) => rt.basePriceMinor))
        : 350000;
    const slug = `hotel-${hotel.slug}`;
    const listing = await prisma.listing.upsert({
      where: { slug },
      update: {
        providerId,
        destinationId: hotel.destinationId,
        spotId: hotel.spotId,
        title: hotel.name,
        titleBn: hotel.banglaName,
        summary: `${hotel.area} · ${hotel.starRating}-star stay`,
        description: hotel.description,
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        fromPriceMinor: minPrice,
        attributes: { hotelSlug: hotel.slug, starRating: hotel.starRating, area: hotel.area },
      },
      create: {
        publicId: `LST-HTL-${hotel.id.slice(0, 8).toUpperCase()}`,
        slug,
        providerId,
        destinationId: hotel.destinationId,
        spotId: hotel.spotId,
        type: 'STAY',
        bookingMode: 'NIGHTS',
        status: hotel.isActive ? 'ACTIVE' : 'ARCHIVED',
        title: hotel.name,
        titleBn: hotel.banglaName,
        summary: `${hotel.area} · ${hotel.starRating}-star stay`,
        description: hotel.description,
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        fromPriceMinor: minPrice,
        currency: 'BDT',
        attributes: { hotelSlug: hotel.slug, starRating: hotel.starRating, area: hotel.area },
        cancellationPolicy: { freeUntilHours: 24, lateRefundPercent: 50, noShowRefundPercent: 0 },
        publishedAt: new Date(),
      },
    });
    if (hotel.listingId !== listing.id) {
      await prisma.hotel.update({ where: { id: hotel.id }, data: { listingId: listing.id } });
    }
    const existingMedia = await prisma.listingMedia.count({ where: { listingId: listing.id } });
    if (existingMedia === 0 && hotel.featuredImage) {
      await prisma.listingMedia.create({
        data: { listingId: listing.id, url: hotel.featuredImage, sortOrder: 0, alt: hotel.name },
      });
    }
  }

  // 2b. Dining venues -> canonical DINING listings
  const venues = await prisma.diningVenue.findMany({
    include: {
      menuItems: { where: { isAvailable: true }, select: { priceMinor: true } },
    },
  });
  for (const venue of venues) {
    let providerId = venue.providerId;
    if (!providerId) {
      const publicId = `PRV-DIN-${venue.code
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8)}`;
      const existing = await prisma.provider.findFirst({
        where: { OR: [{ publicId }, { name: venue.name, destinationId: venue.destinationId }] },
      });
      const provider =
        existing ??
        (await prisma.provider.create({
          data: {
            publicId,
            name: venue.name,
            nameBn: venue.nameBn,
            kindSummary: 'Dining Venue',
            destinationId: venue.destinationId,
            phone: venue.contactPhone,
            status: 'APPROVED',
            verifiedAt: new Date(),
          },
        }));
      providerId = provider.id;
      await prisma.diningVenue.update({ where: { id: venue.id }, data: { providerId } });
    }

    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId, listingType: 'DINING' } },
      update: { status: 'APPROVED' },
      create: { providerId, listingType: 'DINING', status: 'APPROVED' },
    });

    const minPrice =
      venue.menuItems.length > 0 ? Math.min(...venue.menuItems.map((m) => m.priceMinor)) : 25000;
    const slug = `dining-${venue.code.toLowerCase()}`;
    const listing = await prisma.listing.upsert({
      where: { slug },
      update: {
        providerId,
        destinationId: venue.destinationId,
        spotId: venue.spotId,
        title: venue.name,
        titleBn: venue.nameBn,
        summary: venue.address ?? 'Coastal dining & table reservations',
        description: venue.description ?? venue.name,
        fromPriceMinor: minPrice,
        attributes: {
          venueCode: venue.code,
          kind: venue.kind,
          reservationsEnabled: venue.reservationsEnabled,
          deliveryEnabled: venue.deliveryEnabled,
        },
      },
      create: {
        publicId: `LST-DIN-${venue.id.slice(0, 8).toUpperCase()}`,
        slug,
        providerId,
        destinationId: venue.destinationId,
        spotId: venue.spotId,
        type: 'DINING',
        bookingMode: 'ORDER',
        status: venue.isActive ? 'ACTIVE' : 'ARCHIVED',
        title: venue.name,
        titleBn: venue.nameBn,
        summary: venue.address ?? 'Coastal dining & table reservations',
        description: venue.description ?? venue.name,
        fromPriceMinor: minPrice,
        currency: venue.currency,
        attributes: {
          venueCode: venue.code,
          kind: venue.kind,
          reservationsEnabled: venue.reservationsEnabled,
          deliveryEnabled: venue.deliveryEnabled,
        },
        cancellationPolicy: { freeUntilHours: 2, lateRefundPercent: 50, noShowRefundPercent: 0 },
        publishedAt: new Date(),
      },
    });
    if (venue.listingId !== listing.id) {
      await prisma.diningVenue.update({ where: { id: venue.id }, data: { listingId: listing.id } });
    }
    const existingMedia = await prisma.listingMedia.count({ where: { listingId: listing.id } });
    if (existingMedia === 0 && venue.imageUrl) {
      await prisma.listingMedia.create({
        data: { listingId: listing.id, url: venue.imageUrl, sortOrder: 0, alt: venue.name },
      });
    }
  }

  // 2c. Beach points -> canonical SUNBED listings
  const points = await prisma.beachPoint.findMany({
    include: { spot: { select: { id: true, destinationId: true } } },
  });
  for (const bp of points) {
    let providerId = bp.providerId;
    if (!providerId) {
      const publicId = `PRV-SUN-${bp.code.toUpperCase()}`;
      const existing = await prisma.provider.findFirst({
        where: { OR: [{ publicId }, { name: `${bp.name} Sunbeds` }] },
      });
      const provider =
        existing ??
        (await prisma.provider.create({
          data: {
            publicId,
            name: `${bp.name} Sunbeds`,
            kindSummary: 'Beach Sunbeds',
            destinationId: bp.spot.destinationId,
            status: 'APPROVED',
            verifiedAt: new Date(),
          },
        }));
      providerId = provider.id;
      await prisma.beachPoint.update({ where: { id: bp.id }, data: { providerId } });
    }

    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId, listingType: 'SUNBED' } },
      update: { status: 'APPROVED' },
      create: { providerId, listingType: 'SUNBED', status: 'APPROVED' },
    });

    const slug = `sunbed-${bp.code.toLowerCase()}`;
    const listing = await prisma.listing.upsert({
      where: { slug },
      update: {
        providerId,
        destinationId: bp.spot.destinationId,
        spotId: bp.spotId,
        title: `${bp.name} Sunbeds`,
        summary: bp.description ?? 'Hourly beachfront sunbed & umbrella reservations',
        description: bp.description ?? 'Hourly beachfront sunbed & umbrella reservations',
        latitude: bp.latitude,
        longitude: bp.longitude,
        fromPriceMinor: bp.defaultHourlyPriceMinor,
        attributes: { beachPointCode: bp.code },
      },
      create: {
        publicId: `LST-SUN-${bp.code.toUpperCase()}`,
        slug,
        providerId,
        destinationId: bp.spot.destinationId,
        spotId: bp.spotId,
        type: 'SUNBED',
        bookingMode: 'TIME_SLOT',
        status: bp.isActive ? 'ACTIVE' : 'ARCHIVED',
        title: `${bp.name} Sunbeds`,
        summary: bp.description ?? 'Hourly beachfront sunbed & umbrella reservations',
        description: bp.description ?? 'Hourly beachfront sunbed & umbrella reservations',
        latitude: bp.latitude,
        longitude: bp.longitude,
        fromPriceMinor: bp.defaultHourlyPriceMinor,
        currency: bp.currency,
        attributes: { beachPointCode: bp.code },
        cancellationPolicy: { freeUntilHours: 1, lateRefundPercent: 0, noShowRefundPercent: 0 },
        publishedAt: new Date(),
      },
    });
    if (bp.listingId !== listing.id) {
      await prisma.beachPoint.update({ where: { id: bp.id }, data: { listingId: listing.id } });
    }
    const existingMedia = await prisma.listingMedia.count({ where: { listingId: listing.id } });
    if (existingMedia === 0 && bp.imageUrl) {
      await prisma.listingMedia.create({
        data: {
          listingId: listing.id,
          url: bp.imageUrl,
          sortOrder: 0,
          alt: bp.imageAlt ?? bp.name,
        },
      });
    }
  }

  // 3. Seed one APPLIED provider application & one PENDING listing revision for Admin review queues
  const sylhetDest = await prisma.destination.findUnique({
    where: { slug: 'sylhet' },
    select: { id: true },
  });
  const pendingDestId = sylhetDest?.id ?? COXS_BAZAR_ID;
  await prisma.provider.upsert({
    where: { id: PENDING_PROVIDER_ID },
    update: {
      name: 'Sylhet Tea Trails Eco-Resort',
      nameBn: 'সিলেট টি ট্রেইলস ইকো-রিসোর্ট',
      kindSummary: 'Eco-stay & guided tea estate walks',
      destinationId: pendingDestId,
      phone: '+880 1700 000099',
      email: 'farhana@coastline.demo',
      about: 'Family-run hillside cottages overlooking Malnicherra tea gardens.',
      payoutMethodLabel: 'Nagad Business · 01700-***099',
      status: 'APPLIED',
      reviewNote: null,
    },
    create: {
      id: PENDING_PROVIDER_ID,
      publicId: 'PRV-APP-0099',
      name: 'Sylhet Tea Trails Eco-Resort',
      nameBn: 'সিলেট টি ট্রেইলস ইকো-রিসোর্ট',
      kindSummary: 'Eco-stay & guided tea estate walks',
      destinationId: pendingDestId,
      phone: '+880 1700 000099',
      email: 'farhana@coastline.demo',
      about: 'Family-run hillside cottages overlooking Malnicherra tea gardens.',
      payoutMethodLabel: 'Nagad Business · 01700-***099',
      status: 'APPLIED',
    },
  });
  await prisma.providerServiceType.upsert({
    where: { providerId_listingType: { providerId: PENDING_PROVIDER_ID, listingType: 'STAY' } },
    update: { status: 'APPLIED' },
    create: { providerId: PENDING_PROVIDER_ID, listingType: 'STAY', status: 'APPLIED' },
  });
  await prisma.providerServiceType.upsert({
    where: { providerId_listingType: { providerId: PENDING_PROVIDER_ID, listingType: 'TOUR' } },
    update: { status: 'APPLIED' },
    create: { providerId: PENDING_PROVIDER_ID, listingType: 'TOUR', status: 'APPLIED' },
  });
  await prisma.providerMember.upsert({
    where: { providerId_userId: { providerId: PENDING_PROVIDER_ID, userId: APPLICANT_USER_ID } },
    update: { role: 'OWNER' },
    create: { providerId: PENDING_PROVIDER_ID, userId: APPLICANT_USER_ID, role: 'OWNER' },
  });

  // Seed one PENDING listing revision on Sugandha Seafood Kitchen if none exists
  const seafoodListing = await prisma.listing.findUnique({ where: { slug: 'dining-sug-seafood' } });
  if (seafoodListing) {
    const existingRev = await prisma.listingRevision.count({
      where: { listingId: seafoodListing.id, status: 'PENDING' },
    });
    if (existingRev === 0) {
      await prisma.listingRevision.create({
        data: {
          listingId: seafoodListing.id,
          submittedBy: '00000000-0000-4000-8000-000000000005', // Karim Uddin (OWNER)
          status: 'PENDING',
          payload: {
            title: 'Sugandha Seafood Grill & Kitchen',
            summary: 'Beachfront live grill & family dining at Sugandha Point',
            description:
              'Freshly caught Rupchanda, Tiger Prawns, and coastal curries grilled to order steps from the Sugandha sunbed row, with family seating and sunbed delivery.',
            fromPriceMinor: 25000,
          },
        },
      });
    }
  }

  // Ensure default platform settings exist
  const defaultSettings: Array<{ key: string; value: number; description: string }> = [
    {
      key: 'default_commission_bps',
      value: 1000,
      description: 'Default platform commission in basis points (1000 = 10%)',
    },
    {
      key: 'photo_deposit_percent',
      value: 20,
      description: 'Default deposit percentage for accepted photographer and guide bids',
    },
    {
      key: 'booking_hold_minutes',
      value: 10,
      description: 'Minutes inventory is held while a pending checkout completes',
    },
    {
      key: 'desk_open_hour',
      value: 9,
      description: 'Daily desk opening hour in Asia/Dhaka (0–23)',
    },
    {
      key: 'desk_close_hour',
      value: 17,
      description:
        'Daily desk closing hour in Asia/Dhaka (0–24); earlier than opening means overnight',
    },
    {
      key: 'complaint_ack_hours',
      value: 2,
      description: 'Target desk acknowledgement window in hours for visitor complaints',
    },
    {
      key: 'lost_found_hold_days',
      value: 30,
      description: 'Days unclaimed found items are held before expiry review',
    },
  ];
  for (const setting of defaultSettings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: { description: setting.description },
      create: setting,
    });
  }

  // Ensure Cox's Bazar desk staff is also assigned to Sylhet so multi-destination desk filtering works
  await prisma.deskAssignment.upsert({
    where: {
      userId_destinationId: {
        userId: '00000000-0000-4000-8000-000000000007',
        destinationId: COXS_BAZAR_ID,
      },
    },
    update: {},
    create: {
      userId: '00000000-0000-4000-8000-000000000007',
      destinationId: COXS_BAZAR_ID,
    },
  });
}

/**
 * Deterministic demo seed: six Cox's Bazar beach points, sunbeds, and a handful
 * of orders around today so the map and admin views are never empty.
 *
 * Catalogue records are upserted by their stable codes. Orders are demo-only and
 * are cleared on every seed run.
 */
import { createHash, scryptSync } from 'node:crypto';
import process from 'node:process';
import { PrismaClient, type PaymentMethod } from '../src/index';
import { beachPointImageFor } from './beach-point-images';
import { HOTELS } from './seed-hotels';
import { seedDining } from './seed-dining';
import { seedComplaints } from './seed-complaints';
import { seedLostFound } from './seed-lost-found';
import { seedRidePackages } from './seed-ride-packages';
import { seedOfferings } from './seed-offerings';
import { seedPhotographers } from './seed-photographers';
import { syncEngineListingsAndProviders } from './seed-portal-sync';
import { BEACH_SPOT_CONTENT, COXS_BAZAR_ID, seedPlaces, seedWorkspaces } from './seed-places';

const prisma = new PrismaClient();

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function dhakaDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

function dhakaHourToUtc(dateKey: string, hour: number): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour, 0, 0, 0) - DHAKA_OFFSET_MS);
}

function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR_MS);
}

function seedPasswordHash(username: string): string {
  const salt = createHash('sha256')
    .update(`coastline-seed-salt:${username}`)
    .digest('hex')
    .slice(0, 32);
  const derived = scryptSync('Coastline123!', salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

const USERS = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    username: 'admin',
    name: 'Coastline Admin',
    email: 'admin@coastline.demo',
    role: 'ADMIN' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    username: 'rafiq',
    name: 'Rafiq Hasan',
    email: 'rafiq@coastline.demo',
    role: 'TOURIST' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    username: 'nusrat',
    name: 'Nusrat Jahan',
    email: 'nusrat@coastline.demo',
    role: 'TOURIST' as const,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    username: 'tanvir',
    name: 'Tanvir Ahmed',
    email: 'tanvir@coastline.demo',
    role: 'TOURIST' as const,
  },
];

interface PointSeed {
  code: string;
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  openHour: number;
  closeHour: number;
  priceMinor: number;
  sortOrder: number;
  beds: number;
}

const POINTS: PointSeed[] = [
  {
    code: 'SUG',
    name: 'Sugandha Beach',
    description: 'The busy town-end stretch, closest to the hotels and the evening food stalls.',
    latitude: 21.4212,
    longitude: 91.9775,
    openHour: 8,
    closeHour: 18,
    priceMinor: 10000,
    sortOrder: 1,
    beds: 18,
  },
  {
    code: 'KOL',
    name: 'Kolatoli Beach',
    description: 'Wide open sand with the main lifeguard tower and the busiest sunbed line.',
    latitude: 21.415,
    longitude: 91.9835,
    openHour: 8,
    closeHour: 18,
    priceMinor: 10000,
    sortOrder: 2,
    beds: 24,
  },
  {
    code: 'LAB',
    name: 'Laboni Beach',
    description: 'The classic viewpoint: gently sloping sand, shells, and a short walk from town.',
    latitude: 21.4285,
    longitude: 91.9705,
    openHour: 8,
    closeHour: 18,
    priceMinor: 12000,
    sortOrder: 3,
    beds: 20,
  },
  {
    code: 'HIM',
    name: 'Himchari',
    description: 'Cliff-backed beach south of town, where the hills meet the water.',
    latitude: 21.35,
    longitude: 92.028,
    openHour: 8,
    closeHour: 17,
    priceMinor: 15000,
    sortOrder: 4,
    beds: 12,
  },
  {
    code: 'INA',
    name: 'Inani Beach',
    description: 'Long, quiet coral-sand stretch on the marine drive; fewer beds, more space.',
    latitude: 21.2135,
    longitude: 92.048,
    openHour: 8,
    closeHour: 17,
    priceMinor: 15000,
    sortOrder: 5,
    beds: 10,
  },
  {
    code: 'TEK',
    name: 'Teknaf',
    description: 'The far southern tip at the Naf river mouth, looking across to Myanmar.',
    latitude: 20.8462,
    longitude: 92.272,
    openHour: 8,
    closeHour: 17,
    priceMinor: 12000,
    sortOrder: 6,
    beds: 8,
  },
];

interface SeedOrder {
  ref: string;
  touristId: string;
  dayOffset: number;
  lines: Array<{ code: string; hour: number; hours: number }>;
  paidHoursAgo?: number;
  cancelled?: boolean;
  /** Checkout method recorded on the charge (and its refund). */
  method: PaymentMethod;
}

const ORDERS: SeedOrder[] = [
  {
    ref: 'SEED-001',
    method: 'BKASH',
    touristId: USERS[1].id,
    dayOffset: 0,
    lines: [
      { code: 'KOL-001', hour: 9, hours: 2 },
      { code: 'KOL-002', hour: 9, hours: 2 },
    ],
  },
  {
    ref: 'SEED-002',
    method: 'NAGAD',
    touristId: USERS[2].id,
    dayOffset: 0,
    lines: [{ code: 'KOL-003', hour: 11, hours: 2 }],
  },
  {
    ref: 'SEED-003',
    method: 'CARD',
    touristId: USERS[1].id,
    dayOffset: 0,
    lines: [
      { code: 'KOL-005', hour: 14, hours: 3 },
      { code: 'KOL-006', hour: 14, hours: 3 },
    ],
  },
  {
    ref: 'SEED-004',
    method: 'BKASH',
    touristId: USERS[3].id,
    dayOffset: 0,
    lines: [{ code: 'SUG-001', hour: 10, hours: 2 }],
  },
  {
    ref: 'SEED-005',
    method: 'BKASH',
    touristId: USERS[2].id,
    dayOffset: 1,
    lines: [{ code: 'KOL-001', hour: 10, hours: 3 }],
  },
  {
    ref: 'SEED-006',
    method: 'NAGAD',
    touristId: USERS[1].id,
    dayOffset: 1,
    lines: [
      { code: 'LAB-001', hour: 9, hours: 2 },
      { code: 'LAB-002', hour: 9, hours: 2 },
      { code: 'LAB-003', hour: 9, hours: 2 },
    ],
  },
  {
    ref: 'SEED-007',
    method: 'CARD',
    touristId: USERS[3].id,
    dayOffset: 2,
    lines: [{ code: 'HIM-001', hour: 11, hours: 4 }],
  },
  {
    ref: 'SEED-008',
    method: 'BKASH',
    touristId: USERS[1].id,
    dayOffset: 0,
    lines: [{ code: 'KOL-008', hour: 16, hours: 1 }],
    cancelled: true,
  },
];

async function main(): Promise<void> {
  for (const user of USERS) {
    const passwordHash = seedPasswordHash(user.username);
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        username: user.username,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: true,
        passwordHash,
      },
      create: { ...user, passwordHash },
    });
  }

  await seedPlaces(prisma);

  const pointIds = new Map<string, string>();
  const spotIds = new Map<string, string>();
  for (const point of POINTS) {
    // A beach point is the sunbed row of one BEACH spot (WP-05).
    const spotSlug = point.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const spotData = {
      name: point.name,
      kind: 'BEACH' as const,
      description: point.description,
      latitude: point.latitude,
      longitude: point.longitude,
      openHours: { open: point.openHour, close: point.closeHour },
      content: BEACH_SPOT_CONTENT,
      sortOrder: point.sortOrder,
      isActive: true,
    };
    const spot = await prisma.spot.upsert({
      where: { destinationId_slug: { destinationId: COXS_BAZAR_ID, slug: spotSlug } },
      update: spotData,
      create: { destinationId: COXS_BAZAR_ID, slug: spotSlug, ...spotData },
    });
    spotIds.set(point.code, spot.id);

    // Photos come from beach-point-images.ts (null until verified, licensed photos are set).
    const image = beachPointImageFor(point.code);
    const record = await prisma.beachPoint.upsert({
      where: { code: point.code },
      update: {
        spotId: spot.id,
        name: point.name,
        description: point.description,
        latitude: point.latitude,
        longitude: point.longitude,
        openHour: point.openHour,
        closeHour: point.closeHour,
        defaultHourlyPriceMinor: point.priceMinor,
        sortOrder: point.sortOrder,
        isActive: true,
        ...image,
      },
      create: {
        code: point.code,
        spotId: spot.id,
        name: point.name,
        description: point.description,
        latitude: point.latitude,
        longitude: point.longitude,
        openHour: point.openHour,
        closeHour: point.closeHour,
        defaultHourlyPriceMinor: point.priceMinor,
        sortOrder: point.sortOrder,
        ...image,
      },
    });
    pointIds.set(point.code, record.id);

    for (let seq = 1; seq <= point.beds; seq += 1) {
      const code = `${point.code}-${String(seq).padStart(3, '0')}`;
      await prisma.sunbed.upsert({
        where: { code },
        update: {
          beachPointId: record.id,
          seq,
          hourlyPriceMinor: point.priceMinor + (seq % 5 === 0 ? 2000 : 0),
        },
        create: {
          beachPointId: record.id,
          seq,
          code,
          hourlyPriceMinor: point.priceMinor + (seq % 5 === 0 ? 2000 : 0),
        },
      });
    }
  }

  // Seed hotels, room types, and rooms
  for (const hotel of HOTELS) {
    const hotelRecord = await prisma.hotel.upsert({
      where: { slug: hotel.slug },
      update: {
        name: hotel.name,
        banglaName: hotel.banglaName,
        address: hotel.address,
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        starRating: hotel.starRating,
        featuredImage: hotel.featuredImage,
        galleryImages: hotel.galleryImages,
        description: hotel.description,
        phone: hotel.phone,
        email: hotel.email,
        checkInTime: hotel.checkInTime,
        checkOutTime: hotel.checkOutTime,
        amenities: hotel.amenities,
        nearestBeachCode: hotel.nearestBeachCode,
        distanceMeters: hotel.distanceMeters,
        isFeatured: hotel.isFeatured,
        destinationId: COXS_BAZAR_ID,
        spotId: spotIds.get(hotel.nearestBeachCode) ?? null,
        area: hotel.zone.charAt(0) + hotel.zone.slice(1).toLowerCase(),
        isActive: true,
      },
      create: {
        slug: hotel.slug,
        name: hotel.name,
        banglaName: hotel.banglaName,
        address: hotel.address,
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        starRating: hotel.starRating,
        featuredImage: hotel.featuredImage,
        galleryImages: hotel.galleryImages,
        description: hotel.description,
        phone: hotel.phone,
        email: hotel.email,
        checkInTime: hotel.checkInTime,
        checkOutTime: hotel.checkOutTime,
        amenities: hotel.amenities,
        nearestBeachCode: hotel.nearestBeachCode,
        distanceMeters: hotel.distanceMeters,
        isFeatured: hotel.isFeatured,
        destinationId: COXS_BAZAR_ID,
        spotId: spotIds.get(hotel.nearestBeachCode) ?? null,
        area: hotel.zone.charAt(0) + hotel.zone.slice(1).toLowerCase(),
      },
    });

    for (let i = 0; i < hotel.roomTypes.length; i++) {
      const rt = hotel.roomTypes[i];
      const roomTypeRecord = await prisma.roomType.upsert({
        where: {
          hotelId_code: {
            hotelId: hotelRecord.id,
            code: rt.code,
          },
        },
        update: {
          name: rt.name,
          description: rt.description,
          maxGuests: rt.maxGuests,
          bedConfig: rt.bedConfig,
          basePriceMinor: rt.basePriceMinor,
          amenities: rt.amenities,
          images: rt.images,
          sortOrder: i,
          isActive: true,
        },
        create: {
          hotelId: hotelRecord.id,
          code: rt.code,
          name: rt.name,
          description: rt.description,
          maxGuests: rt.maxGuests,
          bedConfig: rt.bedConfig,
          basePriceMinor: rt.basePriceMinor,
          amenities: rt.amenities,
          images: rt.images,
          sortOrder: i,
        },
      });

      for (const roomNum of rt.rooms) {
        await prisma.hotelRoom.upsert({
          where: {
            hotelId_roomNumber: {
              hotelId: hotelRecord.id,
              roomNumber: roomNum,
            },
          },
          update: {
            roomTypeId: roomTypeRecord.id,
            status: 'AVAILABLE',
            isActive: true,
          },
          create: {
            hotelId: hotelRecord.id,
            roomTypeId: roomTypeRecord.id,
            roomNumber: roomNum,
            status: 'AVAILABLE',
          },
        });
      }
    }
  }
  await seedDining(prisma, pointIds, { destinationId: COXS_BAZAR_ID, spotIds });
  await seedWorkspaces(prisma);
  await seedPhotographers(prisma);

  // Demo bookings are created once by reference and then left alone. Nothing
  // is deleted: bookings made in the app carry payments, allocations and
  // ledger entries, which are append-only and never deleted (AGENTS.md).
  // Run `pnpm db:reset` for demo bookings dated today.
  const demoRefs = [...ORDERS.map((order) => order.ref), 'HOTEL-001'];
  const existingDemoRefs = new Set(
    (
      await prisma.order.findMany({
        where: { publicRef: { in: demoRefs } },
        select: { publicRef: true },
      })
    ).map((row) => row.publicRef),
  );

  const beds = await prisma.sunbed.findMany({
    select: { id: true, code: true, hourlyPriceMinor: true },
  });
  const bedByCode = new Map(beds.map((bed) => [bed.code, bed]));
  const today = dhakaDateKey();

  for (const order of ORDERS) {
    if (existingDemoRefs.has(order.ref)) continue;
    const orderDate = new Date(Date.parse(`${today}T00:00:00.000Z`) + order.dayOffset * 86_400_000)
      .toISOString()
      .slice(0, 10);

    const lines = order.lines.map((line) => {
      const bed = bedByCode.get(line.code);
      if (!bed) {
        throw new Error(`Seed bed not found: ${line.code}`);
      }
      return { ...line, bed };
    });

    const totalMinor = lines.reduce((sum, line) => sum + line.bed.hourlyPriceMinor * line.hours, 0);
    const status = order.cancelled ? 'CANCELLED' : 'CONFIRMED';

    const created = await prisma.order.create({
      data: {
        publicRef: order.ref,
        touristId: order.touristId,
        status,
        subtotalMinor: totalMinor,
        totalMinor,
        placedAt: new Date(Date.now() - 10 * 60 * 60 * 1000),
        cancelledAt: order.cancelled ? new Date(Date.now() - 60 * 60 * 1000) : null,
        cancelReason: order.cancelled ? 'Cancelled by visitor' : null,
        payments: {
          create: {
            type: 'CHARGE',
            provider: 'SANDBOX',
            method: order.method,
            amountMinor: totalMinor,
            externalRef: `SBX-${order.ref}`,
          },
        },
        items: {
          create: lines.map((line) => {
            const startAt = dhakaHourToUtc(orderDate, line.hour);
            const endAt = addHours(startAt, line.hours);
            const slots = Array.from({ length: line.hours }, (_, index) =>
              addHours(startAt, index),
            );

            return {
              sunbedId: line.bed.id,
              beachPointCode: line.code.split('-')[0],
              beachPointName:
                POINTS.find((point) => point.code === line.code.split('-')[0])?.name ?? '',
              sunbedCode: line.code,
              startAt,
              endAt,
              unitPriceMinor: line.bed.hourlyPriceMinor,
              totalMinor: line.bed.hourlyPriceMinor * line.hours,
              status: order.cancelled ? 'CANCELLED' : 'RESERVED',
              slots: {
                create: slots.map((slotStart) => ({
                  sunbedId: line.bed.id,
                  slotStart,
                  isActive: !order.cancelled,
                })),
              },
            };
          }),
        },
      },
      include: { items: true },
    });

    if (order.cancelled) {
      await prisma.payment.create({
        data: {
          orderId: created.id,
          type: 'REFUND',
          provider: 'SANDBOX',
          method: order.method,
          amountMinor: totalMinor,
          externalRef: `SBX-REFUND-${order.ref}`,
        },
      });
    }
  }

  // Demo hotel bookings
  const sayeman = await prisma.hotel.findUnique({
    where: { slug: 'sayeman-beach-resort' },
    include: {
      roomTypes: {
        where: { code: 'SAY-DLX-SEA' },
        include: { rooms: { where: { roomNumber: '301' } } },
      },
    },
  });

  if (
    !existingDemoRefs.has('HOTEL-001') &&
    sayeman &&
    sayeman.roomTypes[0] &&
    sayeman.roomTypes[0].rooms[0]
  ) {
    const rt = sayeman.roomTypes[0];
    const room = rt.rooms[0];
    const checkIn = today;
    const checkOut = new Date(Date.parse(`${today}T00:00:00.000Z`) + 2 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const nights = 2;
    const totalMinor = rt.basePriceMinor * nights;

    const hotelOrder = await prisma.order.create({
      data: {
        publicRef: 'HOTEL-001',
        touristId: USERS[1].id,
        status: 'CONFIRMED',
        subtotalMinor: totalMinor,
        totalMinor: totalMinor,
        placedAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
        payments: {
          create: {
            type: 'CHARGE',
            provider: 'SANDBOX',
            method: 'CARD',
            amountMinor: totalMinor,
            externalRef: 'SBX-HOTEL-001',
          },
        },
        hotelBookings: {
          create: {
            hotelId: sayeman.id,
            roomTypeId: rt.id,
            roomId: room.id,
            hotelName: sayeman.name,
            hotelSlug: sayeman.slug,
            roomTypeName: rt.name,
            roomNumber: room.roomNumber,
            checkInDate: checkIn,
            checkOutDate: checkOut,
            nights,
            guestsCount: 2,
            nightlyPriceMinor: rt.basePriceMinor,
            totalMinor,
            status: 'RESERVED',
            nightsStayed: {
              create: [
                {
                  roomId: room.id,
                  stayDate: checkIn,
                },
                {
                  roomId: room.id,
                  stayDate: new Date(Date.parse(`${today}T00:00:00.000Z`) + 1 * 86_400_000)
                    .toISOString()
                    .slice(0, 10),
                },
              ],
            },
          },
        },
      },
    });
  }

  await seedOfferings(prisma);
  await syncEngineListingsAndProviders(prisma);
  await seedRidePackages(prisma);
  await seedLostFound(prisma);
  await seedComplaints(prisma);

  const counts = {
    users: await prisma.user.count(),
    points: await prisma.beachPoint.count(),
    sunbeds: await prisma.sunbed.count(),
    hotels: await prisma.hotel.count(),
    roomTypes: await prisma.roomType.count(),
    hotelRooms: await prisma.hotelRoom.count(),
    orders: await prisma.order.count(),
    hotelBookings: await prisma.hotelBooking.count(),
    venues: await prisma.diningVenue.count(),
    menuItems: await prisma.menuItem.count(),
  };
  console.log(
    `Seeded ${counts.points} beach points, ${counts.sunbeds} sunbeds, ${counts.hotels} hotels, ${counts.roomTypes} room types, ${counts.hotelRooms} rooms, ${counts.orders} orders (${counts.hotelBookings} hotel stays), ${counts.venues} dining venues, ${counts.menuItems} menu items.`,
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

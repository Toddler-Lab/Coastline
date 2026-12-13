/**
 * Unified, live-safe, idempotent showcase dataset loader.
 * Reads all real Bangladesh data from packages/db/data/*.json and populates
 * PostgreSQL in strict foreign-key order without deleting live user records.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type {
  BookingMode,
  ComplaintCategory,
  ComplaintStatus,
  ConversationSubjectType,
  ListingType,
  LostFoundCategory,
  LostFoundKind,
  OfferingBookingStatus,
  OfferingPriceUnit,
  PaymentMethod,
  Prisma,
  PrismaClient,
  ReservationStatus,
  RidePriceUnit,
  UserRole,
  VehicleType,
} from '../src/index';
import { BEACH_SPOT_CONTENT, COXS_BAZAR_ID } from './seed-places';
import { seedLostFound } from './seed-lost-found';
import { seedComplaints } from './seed-complaints';
import { bootstrapTeamAccounts } from './seed-team-bootstrap';
import {
  DAY_MS,
  HOUR_MS,
  addHours,
  dhakaDateKey,
  dhakaDateOffsetKey,
  dhakaHourToUtc,
  hashLostFoundAnswer,
  recomputeReviewRatings,
  upsertSeedUser,
} from './seed-utils';

const DATA_DIR = resolve(__dirname, '../data');

function loadJson<T>(filename: string): T {
  return JSON.parse(readFileSync(resolve(DATA_DIR, filename), 'utf8')) as T;
}

const PORTFOLIO_KEYS = [
  'coxs_laboni',
  'coxs_beach_waves',
  'coxs_inani',
  'coxs_sugandha',
  'coxs_kolatoli',
  'coxs_himchari_coast',
];

export async function seedShowcase(prisma: PrismaClient): Promise<void> {
  const destinationsData = loadJson<{ destinations: any[] }>('destinations.json');
  const usersRolesData = loadJson<{
    settings: Array<{ key: string; value: number; description: string }>;
    users: Array<{ id: string; username: string; name: string; email: string; role: UserRole }>;
    deskAssignments: Array<{ userId: string; destinationSlug: string }>;
    coreProviders: any[];
    pendingApplications: any[];
  }>('users-roles.json');
  const sunbedsData = loadJson<{ beachPoints: any[] }>('sunbeds.json');
  const staysData = loadJson<{ hotels: any[] }>('stays.json');
  const diningData = loadJson<{ venues: any[] }>('dining.json');
  const offeringsData = loadJson<{ activities: any[]; facilities: any[] }>('offerings.json');
  const ridesData = loadJson<{ packages: any[] }>('rides.json');
  const photographersData = loadJson<{ photographers: any[]; packageTemplates: any[] }>(
    'photographers.json',
  );
  const activityData = loadJson<any>('activity.json');

  // 1. Platform settings
  for (const setting of usersRolesData.settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: { description: setting.description },
      create: setting,
    });
  }

  // 2. Core showcase users
  for (const user of usersRolesData.users) {
    await upsertSeedUser(prisma, user);
  }

  // 3. Destinations, non-beach spots, emergency contacts, and spot alerts (non-destructive)
  const destIdBySlug = new Map<string, string>();
  const spotIdByKey = new Map<string, string>(); // `${destSlug}:${spotSlug}` -> spotId

  for (const dest of destinationsData.destinations) {
    const destFields = {
      slug: dest.slug,
      name: dest.name,
      nameBn: dest.nameBn,
      tagline: dest.tagline,
      accent: dest.accent,
      latitude: dest.latitude,
      longitude: dest.longitude,
      mapZoom: dest.mapZoom,
      sortOrder: dest.sortOrder,
      content: dest.content,
      isActive: true,
    };
    await prisma.destination.upsert({
      where: { id: dest.id },
      update: destFields,
      create: { id: dest.id, ...destFields },
    });
    destIdBySlug.set(dest.slug, dest.id);

    for (const [idx, spot] of (dest.spots ?? []).entries()) {
      const spotFields = {
        name: spot.name,
        nameBn: spot.nameBn,
        kind: spot.kind,
        description: spot.description,
        latitude: spot.latitude,
        longitude: spot.longitude,
        sortOrder: idx + 10,
        isActive: true,
      };
      const row = await prisma.spot.upsert({
        where: { destinationId_slug: { destinationId: dest.id, slug: spot.slug } },
        update: spotFields,
        create: { destinationId: dest.id, slug: spot.slug, ...spotFields },
      });
      spotIdByKey.set(`${dest.slug}:${spot.slug}`, row.id);
    }

    for (const contact of dest.emergencyContacts ?? []) {
      await prisma.emergencyContact.upsert({
        where: { id: contact.id },
        update: {
          label: contact.label,
          labelBn: contact.labelBn ?? null,
          phone: contact.phone,
          kind: contact.kind,
          sortOrder: contact.sortOrder ?? 0,
        },
        create: {
          id: contact.id,
          destinationId: dest.id,
          label: contact.label,
          labelBn: contact.labelBn ?? null,
          phone: contact.phone,
          kind: contact.kind,
          sortOrder: contact.sortOrder ?? 0,
        },
      });
    }

    for (const alert of dest.alerts ?? []) {
      const startsAt = new Date(Date.now() - 24 * HOUR_MS);
      const endsAt = new Date(Date.now() + (alert.durationDays ?? 60) * DAY_MS);
      await prisma.spotAlert.upsert({
        where: { id: alert.id },
        update: {
          kind: alert.kind,
          severity: alert.severity,
          title: alert.title,
          body: alert.body,
          startsAt,
          endsAt,
        },
        create: {
          id: alert.id,
          destinationId: dest.id,
          kind: alert.kind,
          severity: alert.severity,
          title: alert.title,
          body: alert.body,
          startsAt,
          endsAt,
        },
      });
    }
  }

  // 4. Desk assignments across all 5 destinations
  for (const assign of usersRolesData.deskAssignments) {
    const destinationId = destIdBySlug.get(assign.destinationSlug);
    if (!destinationId) continue;
    await prisma.deskAssignment.upsert({
      where: { userId_destinationId: { userId: assign.userId, destinationId } },
      update: {},
      create: { userId: assign.userId, destinationId },
    });
  }

  // 5. Beach points & sunbeds (Cox's Bazar)
  const pointIdByCode = new Map<string, string>();
  for (const point of sunbedsData.beachPoints) {
    const spotSlug = point.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const spotData = {
      name: point.name,
      nameBn: point.nameBn ?? null,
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
    spotIdByKey.set(`coxs-bazar:${spotSlug}`, spot.id);

    const bp = await prisma.beachPoint.upsert({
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
        imageUrl: point.imageUrl ?? null,
        imageAlt: point.imageAlt ?? null,
        imageCredit: null,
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
        imageUrl: point.imageUrl ?? null,
        imageAlt: point.imageAlt ?? null,
        imageCredit: null,
      },
    });
    pointIdByCode.set(point.code, bp.id);

    for (let seq = 1; seq <= point.beds; seq += 1) {
      const code = `${point.code}-${String(seq).padStart(3, '0')}`;
      await prisma.sunbed.upsert({
        where: { code },
        update: {
          beachPointId: bp.id,
          seq,
          hourlyPriceMinor: point.priceMinor + (seq % 5 === 0 ? 2000 : 0),
        },
        create: {
          beachPointId: bp.id,
          seq,
          code,
          hourlyPriceMinor: point.priceMinor + (seq % 5 === 0 ? 2000 : 0),
        },
      });
    }
  }

  // 6. Core vertical-isolated providers (Sea Breeze Dining, Sayeman Stay, Kolatoli Sunbeds)
  for (const prv of usersRolesData.coreProviders) {
    const destinationId = destIdBySlug.get(prv.destinationSlug) ?? COXS_BAZAR_ID;
    await prisma.provider.upsert({
      where: { id: prv.id },
      update: {
        name: prv.name,
        nameBn: prv.nameBn ?? null,
        kindSummary: prv.kindSummary ?? null,
        destinationId,
        phone: prv.phone ?? null,
        email: prv.email ?? null,
        about: prv.about ?? null,
        payoutMethodLabel: prv.payoutMethodLabel ?? null,
        status: prv.status ?? 'APPROVED',
        verifiedAt: new Date(),
      },
      create: {
        id: prv.id,
        publicId: prv.publicId,
        name: prv.name,
        nameBn: prv.nameBn ?? null,
        kindSummary: prv.kindSummary ?? null,
        destinationId,
        phone: prv.phone ?? null,
        email: prv.email ?? null,
        about: prv.about ?? null,
        payoutMethodLabel: prv.payoutMethodLabel ?? null,
        status: prv.status ?? 'APPROVED',
        verifiedAt: new Date(),
      },
    });
    for (const st of prv.serviceTypes as ListingType[]) {
      await prisma.providerServiceType.upsert({
        where: { providerId_listingType: { providerId: prv.id, listingType: st } },
        update: { status: 'APPROVED' },
        create: { providerId: prv.id, listingType: st, status: 'APPROVED' },
      });
    }
    for (const member of prv.members ?? []) {
      await prisma.providerMember.upsert({
        where: { providerId_userId: { providerId: prv.id, userId: member.userId } },
        update: { role: member.role },
        create: { providerId: prv.id, userId: member.userId, role: member.role },
      });
    }
  }

  // 7. Hotels, room types & numbered rooms across all 5 destinations
  for (const hotel of staysData.hotels) {
    const destSlug = hotel.destinationSlug ?? 'coxs-bazar';
    const destinationId = destIdBySlug.get(destSlug) ?? COXS_BAZAR_ID;
    const spotId = hotel.spotSlug
      ? (spotIdByKey.get(`${destSlug}:${hotel.spotSlug}`) ?? null)
      : null;
    const area =
      hotel.area ??
      (hotel.zone ? hotel.zone.charAt(0) + hotel.zone.slice(1).toLowerCase() : destSlug);

    const hotelRecord = await prisma.hotel.upsert({
      where: { slug: hotel.slug },
      update: {
        name: hotel.name,
        banglaName: hotel.banglaName ?? null,
        address: hotel.address,
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        starRating: hotel.starRating,
        featuredImage: hotel.featuredImage,
        galleryImages: hotel.galleryImages ?? [],
        description: hotel.description,
        phone: hotel.phone,
        email: hotel.email ?? null,
        checkInTime: hotel.checkInTime ?? '14:00',
        checkOutTime: hotel.checkOutTime ?? '11:00',
        amenities: hotel.amenities ?? [],
        nearestBeachCode: hotel.nearestBeachCode ?? 'NONE',
        distanceMeters: hotel.distanceMeters ?? 500,
        isFeatured: Boolean(hotel.isFeatured),
        destinationId,
        spotId,
        area,
        isActive: true,
      },
      create: {
        slug: hotel.slug,
        name: hotel.name,
        banglaName: hotel.banglaName ?? null,
        address: hotel.address,
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        starRating: hotel.starRating,
        featuredImage: hotel.featuredImage,
        galleryImages: hotel.galleryImages ?? [],
        description: hotel.description,
        phone: hotel.phone,
        email: hotel.email ?? null,
        checkInTime: hotel.checkInTime ?? '14:00',
        checkOutTime: hotel.checkOutTime ?? '11:00',
        amenities: hotel.amenities ?? [],
        nearestBeachCode: hotel.nearestBeachCode ?? 'NONE',
        distanceMeters: hotel.distanceMeters ?? 500,
        isFeatured: Boolean(hotel.isFeatured),
        destinationId,
        spotId,
        area,
      },
    });

    for (let i = 0; i < (hotel.roomTypes ?? []).length; i += 1) {
      const rt = hotel.roomTypes[i];
      const roomTypeRecord = await prisma.roomType.upsert({
        where: { hotelId_code: { hotelId: hotelRecord.id, code: rt.code } },
        update: {
          name: rt.name,
          description: rt.description,
          maxGuests: rt.maxGuests,
          bedConfig: rt.bedConfig,
          basePriceMinor: rt.basePriceMinor,
          amenities: rt.amenities ?? [],
          images: rt.images ?? [],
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
          amenities: rt.amenities ?? [],
          images: rt.images ?? [],
          sortOrder: i,
        },
      });

      for (const roomNum of rt.rooms ?? []) {
        await prisma.hotelRoom.upsert({
          where: { hotelId_roomNumber: { hotelId: hotelRecord.id, roomNumber: roomNum } },
          update: { roomTypeId: roomTypeRecord.id, status: 'AVAILABLE', isActive: true },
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

  // 8. Dining venues, menus & tables across all 5 destinations
  const venueCoordsByCode = new Map<string, { lat?: number; lng?: number }>();
  for (const venue of diningData.venues) {
    const destSlug = venue.destinationSlug ?? 'coxs-bazar';
    const destinationId = destIdBySlug.get(destSlug) ?? COXS_BAZAR_ID;
    const spotId = venue.spotSlug
      ? (spotIdByKey.get(`${destSlug}:${venue.spotSlug}`) ?? null)
      : null;
    const beachPointId = venue.beachPointCode
      ? (pointIdByCode.get(venue.beachPointCode) ?? null)
      : null;
    venueCoordsByCode.set(venue.code, { lat: venue.latitude, lng: venue.longitude });

    const data = {
      name: venue.name,
      nameBn: venue.nameBn ?? null,
      kind: venue.kind,
      description: venue.description,
      address: venue.address ?? null,
      latitude: typeof venue.latitude === 'number' ? venue.latitude : null,
      longitude: typeof venue.longitude === 'number' ? venue.longitude : null,
      contactPhone: venue.contactPhone ?? null,
      imageUrl: venue.imageUrl ?? null,
      cuisineTags: venue.cuisineTags ?? [],
      beachPointId,
      destinationId,
      spotId,
      openHour: venue.openHour,
      closeHour: venue.closeHour,
      reservationsEnabled: Boolean(venue.reservationsEnabled),
      deliveryEnabled: Boolean(venue.deliveryEnabled),
      reservationDepositMinor: venue.reservationDepositMinor ?? 0,
      sortOrder: venue.sortOrder ?? 0,
      isActive: true,
    };
    const record = await prisma.diningVenue.upsert({
      where: { code: venue.code },
      update: data,
      create: { code: venue.code, ...data },
    });

    for (const [categoryIndex, category] of (venue.menu ?? []).entries()) {
      const catRec = await prisma.menuCategory.upsert({
        where: { venueId_name: { venueId: record.id, name: category.name } },
        update: { nameBn: category.nameBn ?? null, sortOrder: categoryIndex },
        create: {
          venueId: record.id,
          name: category.name,
          nameBn: category.nameBn ?? null,
          sortOrder: categoryIndex,
        },
      });
      for (const [itemIndex, item] of (category.items ?? []).entries()) {
        const itemData = {
          nameBn: item.nameBn ?? null,
          description: item.description ?? null,
          priceMinor: item.priceMinor,
          isAvailable: item.isAvailable ?? true,
          sortOrder: itemIndex,
        };
        const existing = await prisma.menuItem.findFirst({
          where: { categoryId: catRec.id, name: item.name },
          select: { id: true },
        });
        if (existing) {
          await prisma.menuItem.update({ where: { id: existing.id }, data: itemData });
        } else {
          await prisma.menuItem.create({
            data: { venueId: record.id, categoryId: catRec.id, name: item.name, ...itemData },
          });
        }
      }
    }

    for (const [index, seats] of (venue.tableSeats ?? []).entries()) {
      const code = `${venue.code}-T${String(index + 1).padStart(2, '0')}`;
      await prisma.diningTable.upsert({
        where: { code },
        update: { venueId: record.id, seats },
        create: { venueId: record.id, code, seats },
      });
    }
  }

  // Link core providers to their designated hotels/venues/beachPoints
  for (const prv of usersRolesData.coreProviders) {
    if (prv.venueCodes?.length) {
      await prisma.diningVenue.updateMany({
        where: { code: { in: prv.venueCodes } },
        data: { providerId: prv.id },
      });
    }
    if (prv.hotelSlugs?.length) {
      await prisma.hotel.updateMany({
        where: { slug: { in: prv.hotelSlugs } },
        data: { providerId: prv.id },
      });
    }
    if (prv.beachPointCodes?.length) {
      await prisma.beachPoint.updateMany({
        where: { code: { in: prv.beachPointCodes } },
        data: { providerId: prv.id },
      });
    }
  }

  // 9. Photographers across all 5 destinations (keeping Rafi=...0002 & Nila=...0003 intact!)
  for (const p of photographersData.photographers) {
    const destinationId = destIdBySlug.get(p.destinationSlug);
    if (!destinationId) continue;
    const spotId = spotIdByKey.get(`${p.destinationSlug}:${p.spotSlug}`) ?? null;

    await upsertSeedUser(prisma, {
      id: p.userId,
      username: p.publicId,
      name: p.userName,
      email: p.email,
      role: 'PROVIDER',
    });

    await prisma.provider.upsert({
      where: { id: p.providerId },
      update: { name: p.userName, destinationId, status: 'APPROVED', verifiedAt: new Date() },
      create: {
        id: p.providerId,
        publicId: `PRV-PH-${p.providerId.slice(-4).toUpperCase()}`,
        name: p.userName,
        destinationId,
        status: 'APPROVED',
        verifiedAt: new Date(),
      },
    });
    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId: p.providerId, listingType: 'PHOTOGRAPHER' } },
      update: { status: 'APPROVED' },
      create: { providerId: p.providerId, listingType: 'PHOTOGRAPHER', status: 'APPROVED' },
    });
    await prisma.providerMember.upsert({
      where: { providerId_userId: { providerId: p.providerId, userId: p.userId } },
      update: { role: 'OWNER' },
      create: { providerId: p.providerId, userId: p.userId, role: 'OWNER' },
    });

    const profile = await prisma.photographerProfile.upsert({
      where: { publicId: p.publicId },
      update: {
        providerId: p.providerId,
        spotId,
        specialty: p.specialty,
        bio: p.bio,
        languages: p.languages,
        styles: p.styles,
        bookingMode: p.bookingMode,
        responseMinutes: p.responseMinutes,
        coverImage: p.coverImage,
        secondaryImage: p.secondaryImage,
        portfolioKeys: PORTFOLIO_KEYS,
        isPublished: true,
      },
      create: {
        publicId: p.publicId,
        providerId: p.providerId,
        spotId,
        specialty: p.specialty,
        bio: p.bio,
        languages: p.languages,
        styles: p.styles,
        bookingMode: p.bookingMode,
        responseMinutes: p.responseMinutes,
        coverImage: p.coverImage,
        secondaryImage: p.secondaryImage,
        portfolioKeys: PORTFOLIO_KEYS,
        isPublished: true,
      },
    });

    for (const [index, tpl] of photographersData.packageTemplates.entries()) {
      await prisma.photographerPackage.upsert({
        where: { photographerId_code: { photographerId: profile.id, code: tpl.code } },
        update: {
          name: tpl.name,
          priceUnit: tpl.priceUnit,
          unitPriceMinor: tpl.unitPriceMinor,
          includedCount: tpl.includedCount,
          extraUnitPriceMinor: tpl.extraUnitPriceMinor,
          durationMinutes: tpl.durationMinutes,
          deliveryHours: tpl.deliveryHours,
          format: tpl.format,
          sortOrder: index,
          isActive: true,
        },
        create: {
          photographerId: profile.id,
          code: tpl.code,
          name: tpl.name,
          priceUnit: tpl.priceUnit,
          unitPriceMinor: tpl.unitPriceMinor,
          includedCount: tpl.includedCount,
          extraUnitPriceMinor: tpl.extraUnitPriceMinor,
          durationMinutes: tpl.durationMinutes,
          deliveryHours: tpl.deliveryHours,
          format: tpl.format,
          sortOrder: index,
          isActive: true,
        },
      });
    }
  }

  // 10. Offerings (Activities, Boats, Tours, Tickets, Rides) + 30-day slots + Facilities
  const OFFERINGS_OWNER_ID = '00000000-0000-4000-8000-000000000012';
  const RIDE_OWNER_ID = '00000000-0000-4000-8000-000000000016';
  const todayStr = dhakaDateKey();

  for (const item of offeringsData.activities) {
    const destinationId = destIdBySlug.get(item.destinationSlug);
    if (!destinationId) continue;
    const spotId = spotIdByKey.get(`${item.destinationSlug}:${item.spotSlug}`) ?? null;
    const spot = spotId
      ? await prisma.spot.findUnique({
          where: { id: spotId },
          select: { latitude: true, longitude: true },
        })
      : null;

    const digest = createHash('sha256')
      .update(`${item.destinationSlug}:${item.providerName}`)
      .digest('hex')
      .slice(0, 8)
      .toUpperCase();
    let provider = await prisma.provider.findFirst({
      where: { destinationId, name: item.providerName },
    });
    if (!provider) {
      provider = await prisma.provider.create({
        data: {
          publicId: `PRV-OFF-${digest}`,
          name: item.providerName,
          destinationId,
          status: 'APPROVED',
          verifiedAt: new Date(),
        },
      });
    }
    await prisma.providerServiceType.upsert({
      where: {
        providerId_listingType: { providerId: provider.id, listingType: item.type as ListingType },
      },
      update: { status: 'APPROVED' },
      create: {
        providerId: provider.id,
        listingType: item.type as ListingType,
        status: 'APPROVED',
      },
    });
    const ownerUserId = item.type === 'RIDE' ? RIDE_OWNER_ID : OFFERINGS_OWNER_ID;
    await prisma.providerMember.upsert({
      where: { providerId_userId: { providerId: provider.id, userId: ownerUserId } },
      update: { role: 'OWNER' },
      create: { providerId: provider.id, userId: ownerUserId, role: 'OWNER' },
    });

    const listing = await prisma.listing.upsert({
      where: { slug: item.slug },
      update: {
        providerId: provider.id,
        destinationId,
        spotId,
        type: item.type as ListingType,
        bookingMode: item.bookingMode as BookingMode,
        status: 'ACTIVE',
        title: item.title,
        titleBn: item.titleBn ?? null,
        summary: item.summary,
        description: item.description,
        latitude: typeof item.latitude === 'number' ? item.latitude : (spot?.latitude ?? null),
        longitude: typeof item.longitude === 'number' ? item.longitude : (spot?.longitude ?? null),
        fromPriceMinor: item.priceMinor,
        attributes: item.attributes as Prisma.InputJsonValue,
      },
      create: {
        publicId: item.publicId,
        slug: item.slug,
        providerId: provider.id,
        destinationId,
        spotId,
        type: item.type as ListingType,
        bookingMode: item.bookingMode as BookingMode,
        status: 'ACTIVE',
        title: item.title,
        titleBn: item.titleBn ?? null,
        summary: item.summary,
        description: item.description,
        latitude: typeof item.latitude === 'number' ? item.latitude : (spot?.latitude ?? null),
        longitude: typeof item.longitude === 'number' ? item.longitude : (spot?.longitude ?? null),
        fromPriceMinor: item.priceMinor,
        currency: 'BDT',
        attributes: item.attributes as Prisma.InputJsonValue,
        cancellationPolicy: { freeUntilHours: 24, lateRefundPercent: 50, noShowRefundPercent: 0 },
        publishedAt: new Date(),
      },
    });

    if ((await prisma.listingMedia.count({ where: { listingId: listing.id } })) === 0) {
      for (const [idx, url] of (item.images ?? []).entries()) {
        await prisma.listingMedia.create({
          data: { listingId: listing.id, url, sortOrder: idx, alt: item.title },
        });
      }
    }

    let offering = await prisma.offering.findFirst({
      where: { listingId: listing.id, name: item.title },
    });
    if (offering) {
      offering = await prisma.offering.update({
        where: { id: offering.id },
        data: {
          priceUnit: item.priceUnit as OfferingPriceUnit,
          priceMinor: item.priceMinor,
          durationMinutes: item.durationMinutes,
          capacity: item.capacity,
          maxQty: item.maxQty,
          isActive: true,
        },
      });
    } else {
      offering = await prisma.offering.create({
        data: {
          listingId: listing.id,
          name: item.title,
          nameBn: item.titleBn ?? null,
          priceUnit: item.priceUnit as OfferingPriceUnit,
          priceMinor: item.priceMinor,
          durationMinutes: item.durationMinutes,
          capacity: item.capacity,
          maxQty: item.maxQty,
        },
      });
    }

    // Generate slots for the next 14 days (fast and sufficient for booking UI & scheduler)
    const slotRows: Array<{
      offeringId: string;
      startsAt: Date;
      endsAt: Date;
      capacity: number;
    }> = [];
    for (let d = -5; d <= 14; d += 1) {
      const dateStr = dhakaDateOffsetKey(d);
      for (const t of item.startTimes ?? ['09:00']) {
        const [hh, mm] = t.split(':').map(Number);
        const startsAt = dhakaHourToUtc(dateStr, hh, mm || 0);
        const endsAt = new Date(startsAt.getTime() + (item.durationMinutes ?? 60) * 60_000);
        slotRows.push({ offeringId: offering.id, startsAt, endsAt, capacity: item.capacity });
      }
    }
    await prisma.offeringSlot.createMany({ data: slotRows, skipDuplicates: true });
  }

  for (const fac of offeringsData.facilities) {
    const destinationId = destIdBySlug.get(fac.destinationSlug);
    if (!destinationId) continue;
    const spotId = spotIdByKey.get(`${fac.destinationSlug}:${fac.spotSlug}`) ?? null;
    const destName =
      destinationsData.destinations.find((d) => d.slug === fac.destinationSlug)?.name ??
      fac.destinationSlug;

    let provider = await prisma.provider.findFirst({
      where: { destinationId, name: `${destName} Visitor Services` },
    });
    if (!provider) {
      provider = await prisma.provider.create({
        data: {
          publicId: `PRV-FAC-${fac.destinationSlug.slice(0, 4).toUpperCase()}`,
          name: `${destName} Visitor Services`,
          destinationId,
          status: 'APPROVED',
          verifiedAt: new Date(),
        },
      });
    }
    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId: provider.id, listingType: 'FACILITY' } },
      update: { status: 'APPROVED' },
      create: { providerId: provider.id, listingType: 'FACILITY', status: 'APPROVED' },
    });
    await prisma.listing.upsert({
      where: { slug: fac.slug },
      update: {
        title: fac.title,
        titleBn: fac.titleBn ?? null,
        summary: fac.summary,
        description: fac.summary,
        latitude: fac.latitude,
        longitude: fac.longitude,
        status: 'ACTIVE',
        attributes: { facilityKind: fac.category },
      },
      create: {
        publicId: `LST-${createHash('sha256').update(fac.slug).digest('hex').slice(0, 8).toUpperCase()}`,
        slug: fac.slug,
        providerId: provider.id,
        destinationId,
        spotId,
        type: 'FACILITY',
        bookingMode: 'INFO',
        status: 'ACTIVE',
        title: fac.title,
        titleBn: fac.titleBn ?? null,
        summary: fac.summary,
        description: fac.summary,
        latitude: fac.latitude,
        longitude: fac.longitude,
        fromPriceMinor: 0,
        currency: 'BDT',
        attributes: { facilityKind: fac.category },
        publishedAt: new Date(),
      },
    });
  }

  // 11. Sync canonical Providers & Listings for every Hotel, DiningVenue, and BeachPoint
  const hotels = await prisma.hotel.findMany({
    include: { roomTypes: { where: { isActive: true }, select: { basePriceMinor: true } } },
  });
  for (const hotel of hotels) {
    let providerId = hotel.providerId;
    if (!providerId) {
      const publicId = `PRV-HTL-${createHash('sha256').update(hotel.slug).digest('hex').slice(0, 8).toUpperCase()}`;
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
        publicId: `LST-HTL-${createHash('sha256').update(hotel.slug).digest('hex').slice(0, 8).toUpperCase()}`,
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
    if (
      (await prisma.listingMedia.count({ where: { listingId: listing.id } })) === 0 &&
      hotel.featuredImage
    ) {
      await prisma.listingMedia.create({
        data: { listingId: listing.id, url: hotel.featuredImage, sortOrder: 0, alt: hotel.name },
      });
    }
  }

  const venues = await prisma.diningVenue.findMany({
    include: { menuItems: { where: { isAvailable: true }, select: { priceMinor: true } } },
  });
  for (const venue of venues) {
    let providerId = venue.providerId;
    if (!providerId) {
      const publicId = `PRV-DIN-${createHash('sha256').update(venue.code).digest('hex').slice(0, 8).toUpperCase()}`;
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
    const coords = venueCoordsByCode.get(venue.code);
    const listing = await prisma.listing.upsert({
      where: { slug },
      update: {
        providerId,
        destinationId: venue.destinationId,
        spotId: venue.spotId,
        title: venue.name,
        titleBn: venue.nameBn,
        summary: venue.address ?? 'Local dining & table reservations',
        description: venue.description ?? venue.name,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        fromPriceMinor: minPrice,
        attributes: {
          venueCode: venue.code,
          kind: venue.kind,
          reservationsEnabled: venue.reservationsEnabled,
          deliveryEnabled: venue.deliveryEnabled,
        },
      },
      create: {
        publicId: `LST-DIN-${createHash('sha256').update(venue.code).digest('hex').slice(0, 8).toUpperCase()}`,
        slug,
        providerId,
        destinationId: venue.destinationId,
        spotId: venue.spotId,
        type: 'DINING',
        bookingMode: 'ORDER',
        status: venue.isActive ? 'ACTIVE' : 'ARCHIVED',
        title: venue.name,
        titleBn: venue.nameBn,
        summary: venue.address ?? 'Local dining & table reservations',
        description: venue.description ?? venue.name,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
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
    if (
      (await prisma.listingMedia.count({ where: { listingId: listing.id } })) === 0 &&
      venue.imageUrl
    ) {
      await prisma.listingMedia.create({
        data: { listingId: listing.id, url: venue.imageUrl, sortOrder: 0, alt: venue.name },
      });
    }
  }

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
    if (
      (await prisma.listingMedia.count({ where: { listingId: listing.id } })) === 0 &&
      bp.imageUrl
    ) {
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

  // 12. Ride packages across all 5 destinations
  for (const item of ridesData.packages) {
    const destinationId = destIdBySlug.get(item.destinationSlug);
    if (!destinationId) continue;
    const digest = createHash('sha256')
      .update(`${item.destinationSlug}:${item.providerName}`)
      .digest('hex')
      .slice(0, 8)
      .toUpperCase();
    let provider = await prisma.provider.findFirst({
      where: { name: item.providerName, destinationId },
    });
    if (!provider) {
      provider = await prisma.provider.create({
        data: {
          publicId: `PRV-RIDE-${digest}`,
          name: item.providerName,
          destinationId,
          status: 'APPROVED',
          verifiedAt: new Date(),
        },
      });
    }
    await prisma.providerMember.upsert({
      where: { providerId_userId: { providerId: provider.id, userId: RIDE_OWNER_ID } },
      update: { role: 'OWNER' },
      create: { providerId: provider.id, userId: RIDE_OWNER_ID, role: 'OWNER' },
    });
    await prisma.providerServiceType.upsert({
      where: { providerId_listingType: { providerId: provider.id, listingType: 'RIDE' } },
      update: { status: 'APPROVED' },
      create: { providerId: provider.id, listingType: 'RIDE', status: 'APPROVED' },
    });
    const spot = await prisma.spot.findFirst({
      where: { destinationId, name: item.spotName, isActive: true },
    });
    const {
      id: _id,
      slug,
      title,
      titleBn,
      destinationSlug: _ds,
      destinationName: _dn,
      spotName: _sn,
      providerName: _pn,
      fareMinor,
      image,
      ...attributes
    } = item;
    const listing = await prisma.listing.upsert({
      where: { slug },
      update: {
        providerId: provider.id,
        destinationId,
        spotId: spot?.id ?? null,
        latitude: spot?.latitude ?? null,
        longitude: spot?.longitude ?? null,
      },
      create: {
        publicId: `RPKG-${createHash('sha256').update(slug).digest('hex').slice(0, 8).toUpperCase()}`,
        slug,
        providerId: provider.id,
        destinationId,
        spotId: spot?.id ?? null,
        type: 'RIDE',
        bookingMode: 'TIME_SLOT',
        status: 'ACTIVE',
        title,
        titleBn,
        summary: `${item.routeOrigin} → ${item.routeDestination}`,
        description: item.safetyNote,
        latitude: spot?.latitude ?? null,
        longitude: spot?.longitude ?? null,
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
    if ((await prisma.listingMedia.count({ where: { listingId: listing.id } })) === 0 && image) {
      await prisma.listingMedia.create({
        data: { listingId: listing.id, url: image, sortOrder: 0, alt: title },
      });
    }
  }

  // 13. Pending provider applications + pending listing revision for /admin queues
  for (const app of usersRolesData.pendingApplications) {
    const destinationId = destIdBySlug.get(app.destinationSlug) ?? COXS_BAZAR_ID;
    await prisma.provider.upsert({
      where: { id: app.id },
      update: {
        name: app.name,
        nameBn: app.nameBn ?? null,
        kindSummary: app.kindSummary,
        destinationId,
        phone: app.phone,
        email: app.email,
        about: app.about,
        payoutMethodLabel: app.payoutMethodLabel,
        status: 'APPLIED',
        reviewNote: null,
      },
      create: {
        id: app.id,
        publicId: app.publicId,
        name: app.name,
        nameBn: app.nameBn ?? null,
        kindSummary: app.kindSummary,
        destinationId,
        phone: app.phone,
        email: app.email,
        about: app.about,
        payoutMethodLabel: app.payoutMethodLabel,
        status: 'APPLIED',
      },
    });
    for (const st of app.serviceTypes as ListingType[]) {
      await prisma.providerServiceType.upsert({
        where: { providerId_listingType: { providerId: app.id, listingType: st } },
        update: { status: 'APPLIED' },
        create: { providerId: app.id, listingType: st, status: 'APPLIED' },
      });
    }
    await prisma.providerMember.upsert({
      where: { providerId_userId: { providerId: app.id, userId: app.ownerUserId } },
      update: { role: 'OWNER' },
      create: { providerId: app.id, userId: app.ownerUserId, role: 'OWNER' },
    });
  }

  const seafoodListing = await prisma.listing.findUnique({ where: { slug: 'dining-sug-seafood' } });
  if (seafoodListing) {
    const existingRev = await prisma.listingRevision.count({
      where: { listingId: seafoodListing.id, status: 'PENDING' },
    });
    if (existingRev === 0) {
      await prisma.listingRevision.create({
        data: {
          listingId: seafoodListing.id,
          submittedBy: '00000000-0000-4000-8000-000000000005',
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

  // 14. Showcase Transactions (all idempotent by publicRef / id — never overwrites live activity)
  await seedShowcaseActivity(prisma, activityData, destIdBySlug, spotIdByKey, todayStr);

  // 15. Cox's Bazar lost & found + complaints (idempotent) + multi-destination additions
  await seedLostFound(prisma);
  await seedComplaints(prisma);
  await seedExtraHelpItems(prisma, activityData, destIdBySlug, spotIdByKey);

  // 16. Recompute all listing/provider/photographer ratings strictly from PUBLISHED reviews
  await recomputeReviewRatings(prisma);

  // 17. Optional env-driven team/admin accounts
  await bootstrapTeamAccounts(prisma);
}

async function seedShowcaseActivity(
  prisma: PrismaClient,
  activity: any,
  destIdBySlug: Map<string, string>,
  spotIdByKey: Map<string, string>,
  today: string,
): Promise<void> {
  // 14a. Sunbed orders
  const beds = await prisma.sunbed.findMany({
    include: { beachPoint: { select: { code: true, name: true, providerId: true } } },
  });
  const bedByCode = new Map(beds.map((b) => [b.code, b]));

  for (const ord of activity.sunbedOrders ?? []) {
    const exists = await prisma.order.findUnique({
      where: { publicRef: ord.ref },
      select: { id: true },
    });
    if (exists) continue;
    const orderDate = dhakaDateOffsetKey(ord.dayOffset ?? 0);
    const lines = ord.lines.map((l: any) => {
      const bed = bedByCode.get(l.code);
      if (!bed) throw new Error(`Seed bed not found: ${l.code}`);
      return { ...l, bed };
    });
    const totalMinor = lines.reduce(
      (sum: number, l: any) => sum + l.bed.hourlyPriceMinor * l.hours,
      0,
    );
    const status = ord.cancelled ? 'CANCELLED' : 'CONFIRMED';

    const created = await prisma.order.create({
      data: {
        publicRef: ord.ref,
        touristId: ord.touristId,
        status,
        subtotalMinor: totalMinor,
        totalMinor,
        placedAt: new Date(Date.now() - 10 * HOUR_MS),
        cancelledAt: ord.cancelled ? new Date(Date.now() - HOUR_MS) : null,
        cancelReason: ord.cancelled ? 'Cancelled by visitor' : null,
        payments: {
          create: {
            type: 'CHARGE',
            provider: 'SANDBOX',
            method: ord.method as PaymentMethod,
            amountMinor: totalMinor,
            externalRef: `SBX-${ord.ref}`,
          },
        },
        items: {
          create: lines.map((line: any) => {
            const startAt = dhakaHourToUtc(orderDate, line.hour);
            const endAt = addHours(startAt, line.hours);
            const slots = Array.from({ length: line.hours }, (_, i) => addHours(startAt, i));
            return {
              sunbedId: line.bed.id,
              beachPointCode: line.bed.beachPoint.code,
              beachPointName: line.bed.beachPoint.name,
              sunbedCode: line.code,
              startAt,
              endAt,
              unitPriceMinor: line.bed.hourlyPriceMinor,
              totalMinor: line.bed.hourlyPriceMinor * line.hours,
              status: ord.cancelled ? 'CANCELLED' : ord.checkedIn ? 'CHECKED_IN' : 'RESERVED',
              checkedInAt: ord.checkedIn ? startAt : null,
              slots: {
                create: slots.map((slotStart) => ({
                  sunbedId: line.bed.id,
                  slotStart,
                  isActive: !ord.cancelled,
                })),
              },
            };
          }),
        },
      },
      include: { payments: true },
    });

    if (ord.cancelled) {
      await prisma.payment.create({
        data: {
          orderId: created.id,
          type: 'REFUND',
          provider: 'SANDBOX',
          method: ord.method as PaymentMethod,
          amountMinor: totalMinor,
          externalRef: `SBX-REFUND-${ord.ref}`,
        },
      });
    } else if (created.payments[0] && lines[0]?.bed.beachPoint.providerId) {
      await recordBalancedChargeLedger(
        prisma,
        created.payments[0].id,
        lines[0].bed.beachPoint.providerId,
        'SUNBED',
        totalMinor,
        `Sunbed order ${ord.ref}`,
      );
    }
  }

  // 14b. Hotel orders across multiple destinations
  for (const hOrd of activity.hotelOrders ?? []) {
    const exists = await prisma.order.findUnique({
      where: { publicRef: hOrd.ref },
      select: { id: true },
    });
    if (exists) continue;
    const hotel = await prisma.hotel.findUnique({
      where: { slug: hOrd.hotelSlug },
      include: {
        roomTypes: {
          where: { code: hOrd.roomTypeCode },
          include: { rooms: { where: { roomNumber: hOrd.roomNumber } } },
        },
      },
    });
    const rt = hotel?.roomTypes[0];
    const room = rt?.rooms[0];
    if (!hotel || !rt || !room) continue;

    const checkIn = dhakaDateOffsetKey(hOrd.checkInOffsetDays ?? 0);
    const checkOut = dhakaDateOffsetKey((hOrd.checkInOffsetDays ?? 0) + hOrd.nights);
    const totalMinor = rt.basePriceMinor * hOrd.nights;
    const stayDates = Array.from({ length: hOrd.nights }, (_, idx) =>
      dhakaDateOffsetKey((hOrd.checkInOffsetDays ?? 0) + idx),
    );

    const created = await prisma.order.create({
      data: {
        publicRef: hOrd.ref,
        touristId: hOrd.touristId,
        status: 'CONFIRMED',
        subtotalMinor: totalMinor,
        totalMinor,
        placedAt: new Date(Date.now() - 4 * HOUR_MS),
        payments: {
          create: {
            type: 'CHARGE',
            provider: 'SANDBOX',
            method: hOrd.method as PaymentMethod,
            amountMinor: totalMinor,
            externalRef: `SBX-${hOrd.ref}`,
          },
        },
        hotelBookings: {
          create: {
            hotelId: hotel.id,
            roomTypeId: rt.id,
            roomId: room.id,
            hotelName: hotel.name,
            hotelSlug: hotel.slug,
            roomTypeName: rt.name,
            roomNumber: room.roomNumber,
            checkInDate: checkIn,
            checkOutDate: checkOut,
            nights: hOrd.nights,
            guestsCount: hOrd.guestsCount ?? 2,
            nightlyPriceMinor: rt.basePriceMinor,
            totalMinor,
            status: hOrd.status ?? 'RESERVED',
            nightsStayed: {
              create: stayDates.map((stayDate) => ({ roomId: room.id, stayDate })),
            },
          },
        },
      },
      include: { payments: true },
    });

    if (created.payments[0] && hotel.providerId) {
      await recordBalancedChargeLedger(
        prisma,
        created.payments[0].id,
        hotel.providerId,
        'STAY',
        totalMinor,
        `Hotel stay ${hOrd.ref}`,
      );
    }
  }

  // 14c. Dining table reservations
  for (const res of activity.diningReservations ?? []) {
    const exists = await prisma.tableReservation.findUnique({
      where: { publicRef: res.publicRef },
      select: { id: true },
    });
    if (exists) continue;
    const venue = await prisma.diningVenue.findUnique({
      where: { code: res.venueCode },
      include: { tables: { orderBy: { code: 'asc' } } },
    });
    const table = venue?.tables[res.tableIndex ?? 0];
    if (!venue || !table) continue;
    const dateKey = dhakaDateOffsetKey(res.dayOffset ?? 0);
    const startAt = dhakaHourToUtc(dateKey, res.hour);
    const endAt = addHours(startAt, 2);
    await prisma.tableReservation.create({
      data: {
        publicRef: res.publicRef,
        touristId: res.touristId,
        venueId: venue.id,
        tableId: table.id,
        venueCode: venue.code,
        venueName: venue.name,
        tableCode: table.code,
        partySize: res.partySize,
        startAt,
        endAt,
        status: res.status as ReservationStatus,
        depositMinor: venue.reservationDepositMinor,
        note: res.note ?? null,
        checkedInAt: res.status === 'CHECKED_IN' ? startAt : null,
        slots: {
          create: [
            { tableId: table.id, slotStart: startAt, isActive: true },
            { tableId: table.id, slotStart: addHours(startAt, 1), isActive: true },
          ],
        },
      },
    });
  }

  // 14d. Sunbed food delivery orders (kitchen board)
  for (const fo of activity.sunbedFoodOrders ?? []) {
    const exists = await prisma.foodOrder.findUnique({
      where: { publicRef: fo.publicRef },
      select: { id: true },
    });
    if (exists) continue;
    const venue = await prisma.diningVenue.findUnique({
      where: { code: fo.venueCode },
      include: { menuItems: true },
    });
    const order = await prisma.order.findUnique({
      where: { publicRef: fo.sunbedOrderRef },
      include: { items: true },
    });
    const orderItem = order?.items[0];
    if (!venue || !orderItem) continue;

    const lineRows = (fo.items ?? [])
      .map((i: any) => {
        const mi = venue.menuItems.find((m) => m.name === i.name);
        if (!mi) return null;
        return {
          menuItemId: mi.id,
          itemName: mi.name,
          quantity: i.qty,
          unitPriceMinor: mi.priceMinor,
          totalMinor: mi.priceMinor * i.qty,
        };
      })
      .filter(Boolean) as Array<{
      menuItemId: string;
      itemName: string;
      quantity: number;
      unitPriceMinor: number;
      totalMinor: number;
    }>;
    if (lineRows.length === 0) continue;
    const totalMinor = lineRows.reduce((s, r) => s + r.totalMinor, 0);

    const created = await prisma.foodOrder.create({
      data: {
        publicRef: fo.publicRef,
        touristId: fo.touristId,
        venueId: venue.id,
        orderItemId: orderItem.id,
        venueCode: venue.code,
        venueName: venue.name,
        sunbedCode: orderItem.sunbedCode,
        beachPointCode: orderItem.beachPointCode,
        beachPointName: orderItem.beachPointName,
        status: fo.status,
        subtotalMinor: totalMinor,
        totalMinor,
        note: fo.note ?? null,
        items: { create: lineRows },
        payments: {
          create: {
            type: 'CHARGE',
            provider: 'SANDBOX',
            method: 'BKASH',
            amountMinor: totalMinor,
            externalRef: `SBX-${fo.publicRef}`,
          },
        },
      },
      include: { payments: true },
    });

    if (created.payments[0] && venue.providerId) {
      await recordBalancedChargeLedger(
        prisma,
        created.payments[0].id,
        venue.providerId,
        'DINING',
        totalMinor,
        `Sunbed food order ${fo.publicRef}`,
      );
    }
  }

  // 14e. Offering bookings (activities / boats / tours / tickets)
  for (const ob of activity.offeringBookings ?? []) {
    const exists = await prisma.offeringBooking.findUnique({
      where: { publicRef: ob.publicRef },
      select: { id: true },
    });
    if (exists) continue;
    const listing = await prisma.listing.findUnique({
      where: { slug: ob.listingSlug },
      include: { offerings: { include: { slots: { orderBy: { startsAt: 'asc' } } } } },
    });
    const offering = listing?.offerings[0];
    if (!listing || !offering) continue;

    const targetDate = dhakaDateOffsetKey(ob.dayOffset ?? 0);
    const slot =
      offering.slots.find((s) => dhakaDateKey(s.startsAt) === targetDate) ?? offering.slots[0];
    if (!slot) continue;
    const totalMinor = offering.priceMinor * ob.qty;

    const created = await prisma.offeringBooking.create({
      data: {
        publicRef: ob.publicRef,
        touristId: ob.touristId,
        listingId: listing.id,
        providerId: listing.providerId,
        destinationId: listing.destinationId,
        spotId: listing.spotId,
        status: ob.status as OfferingBookingStatus,
        totalMinor,
        currency: 'BDT',
        commissionBps: 1000,
        snapshot: { title: listing.title, offeringName: offering.name, qty: ob.qty },
        checkedInAt: ob.status === 'COMPLETED' ? slot.startsAt : null,
        lines: {
          create: {
            offeringId: offering.id,
            slotId: slot.id,
            quantity: ob.qty,
            unitPriceMinor: offering.priceMinor,
            lineTotalMinor: totalMinor,
            nameSnapshot: offering.name,
          },
        },
        payments: {
          create: {
            type: 'CHARGE',
            provider: 'SANDBOX',
            method: (ob.method ?? 'BKASH') as PaymentMethod,
            amountMinor: totalMinor,
            externalRef: `SBX-${ob.publicRef}`,
          },
        },
      },
      include: { payments: true },
    });

    if (created.payments[0]) {
      await recordBalancedChargeLedger(
        prisma,
        created.payments[0].id,
        listing.providerId,
        listing.type,
        totalMinor,
        `Offering booking ${ob.publicRef}`,
      );
    }
  }

  // 14f. Shared Tour Routes
  const routeIdByCode = new Map<string, string>();
  for (const rt of activity.tourRoutes ?? []) {
    const rec = await prisma.tourRoute.upsert({
      where: { shareCode: rt.shareCode },
      update: { title: rt.title },
      create: {
        shareCode: rt.shareCode,
        creatorId: rt.creatorId ?? null,
        title: rt.title,
        origin: rt.origin,
        destination: rt.destination,
        checkpoints: rt.checkpoints ?? [],
        geometry: rt.geometry,
        geometrySource: rt.geometrySource ?? 'fixture',
        isDemoGeometry: Boolean(rt.isDemoGeometry),
        distanceMeters: rt.distanceMeters ?? null,
        durationSeconds: rt.durationSeconds ?? null,
      },
    });
    routeIdByCode.set(rt.shareCode, rec.id);
  }

  // 14g. Photographer quote requests (non-destructive)
  for (const req of activity.photoQuoteRequests ?? []) {
    const exists = await prisma.quoteRequest.findUnique({
      where: { publicRef: req.publicRef },
      select: { id: true },
    });
    if (exists) continue;
    const destinationId = destIdBySlug.get(req.destinationSlug);
    if (!destinationId) continue;
    const spotId = spotIdByKey.get(`${req.destinationSlug}:${req.spotSlug}`) ?? null;
    await prisma.quoteRequest.create({
      data: {
        publicRef: req.publicRef,
        touristId: req.touristId,
        destinationId,
        spotId,
        shootDate: dhakaDateOffsetKey(req.dayOffset ?? 1),
        timeWindow: req.timeWindow,
        partySize: req.partySize,
        style: req.style,
        expectedCount: req.expectedCount,
        budgetMinor: req.budgetMinor,
        notes: req.notes,
        bidsCloseAt: new Date(Date.now() + 24 * HOUR_MS),
        status: 'OPEN',
      },
    });
  }

  // 14h. Ride quote requests & sealed bids
  for (const rreq of activity.rideQuoteRequests ?? []) {
    const exists = await prisma.rideQuoteRequest.findUnique({
      where: { publicRef: rreq.publicRef },
      select: { id: true },
    });
    if (exists) continue;
    const destinationId = destIdBySlug.get(rreq.destinationSlug);
    if (!destinationId) continue;
    const spotId = spotIdByKey.get(`${rreq.destinationSlug}:${rreq.spotSlug}`) ?? null;
    const tourRouteId = rreq.routeShareCode
      ? (routeIdByCode.get(rreq.routeShareCode) ?? null)
      : null;

    const createdReq = await prisma.rideQuoteRequest.create({
      data: {
        publicRef: rreq.publicRef,
        touristId: rreq.touristId,
        destinationId,
        spotId,
        vehicleType: rreq.vehicleType as VehicleType,
        withDriver: true,
        rideDate: dhakaDateOffsetKey(rreq.dayOffset ?? 1),
        timeWindow: rreq.timeWindow,
        pickupPoint: rreq.pickupLabel,
        dropoffPoint: rreq.dropoffLabel,
        passengerCount: rreq.passengers ?? 3,
        priceUnit: 'FULL_DAY' as RidePriceUnit,
        estimatedHours: 6,
        budgetMinor: rreq.budgetMinor,
        notes: rreq.notes,
        tourRouteId,
        bidsCloseAt: new Date(Date.now() + 24 * HOUR_MS),
        status: 'OPEN',
      },
    });

    for (const bid of rreq.bids ?? []) {
      const provider = await prisma.provider.findFirst({
        where: { name: bid.providerName, destinationId },
        select: { id: true },
      });
      if (!provider) continue;
      await prisma.rideBid.create({
        data: {
          requestId: createdReq.id,
          providerId: provider.id,
          vehicleType: rreq.vehicleType as VehicleType,
          vehicleLabel: bid.message.split(',')[0] ?? 'AC Sedan',
          withDriver: true,
          priceUnit: 'FULL_DAY',
          unitPriceMinor: bid.amountMinor,
          includedHours: 6,
          extraHourPriceMinor: 40000,
          estimatedTotalMinor: bid.amountMinor,
          message: bid.message,
          status: 'ACTIVE',
        },
      });
    }
  }

  // 14i. Verified PUBLISHED reviews
  for (const rev of activity.reviews ?? []) {
    const exists = await prisma.review.findUnique({
      where: { bookingRef: rev.bookingRef },
      select: { id: true },
    });
    if (exists) continue;
    const listing = await prisma.listing.findUnique({
      where: { slug: rev.listingSlug },
      select: { id: true, providerId: true },
    });
    if (!listing) continue;
    await prisma.review.create({
      data: {
        bookingRef: rev.bookingRef,
        listingId: listing.id,
        providerId: listing.providerId,
        touristId: rev.touristId,
        rating: rev.rating,
        body: rev.body ?? null,
        reply: rev.reply ?? null,
        repliedAt: rev.reply ? new Date(Date.now() - 2 * HOUR_MS) : null,
        status: 'PUBLISHED',
      },
    });
  }

  // 14j. Inbox conversations & notifications
  for (const conv of activity.conversations ?? []) {
    const exists = await prisma.conversation.findUnique({
      where: { id: conv.id },
      select: { id: true },
    });
    if (exists) continue;
    await prisma.conversation.create({
      data: {
        id: conv.id,
        subjectType: conv.subjectType as ConversationSubjectType,
        subjectId: conv.subjectId,
        touristId: conv.touristId,
        providerId: conv.providerId ?? null,
        messages: {
          create: (conv.messages ?? []).map((m: any, idx: number) => ({
            senderId: m.senderId,
            body: m.body,
            createdAt: new Date(Date.now() - (10 - idx * 3) * 60_000),
          })),
        },
      },
    });
  }

  for (const notif of activity.notifications ?? []) {
    await prisma.notification.upsert({
      where: { id: notif.id },
      update: {},
      create: {
        id: notif.id,
        userId: notif.userId,
        kind: notif.kind,
        title: notif.title,
        body: notif.body,
        link: notif.link ?? null,
      },
    });
  }

  // 14k. Seed 1 PAID payout for Sayeman Beach Resort so /provider earnings & /admin/payouts showcase cleanly
  const existingPayout = await prisma.payout.findUnique({
    where: { publicRef: 'PAY-SEED0001' },
    select: { id: true },
  });
  if (!existingPayout) {
    const alloc = await prisma.paymentAllocation.findFirst({
      where: {
        providerId: '50000000-0000-4000-8000-000000000014',
        payoutItem: null,
      },
      orderBy: { createdAt: 'asc' },
    });
    if (alloc) {
      await prisma.$transaction(async (tx) => {
        const payout = await tx.payout.create({
          data: {
            publicRef: 'PAY-SEED0001',
            providerId: alloc.providerId!,
            periodStart: new Date(Date.now() - 14 * DAY_MS),
            periodEnd: new Date(Date.now() - DAY_MS),
            amountMinor: alloc.providerNetMinor,
            currency: alloc.currency,
            status: 'PAID',
            methodLabel: 'City Bank · ****4110',
            reference: `SBX-PAYOUT-${today}`,
            paidAt: new Date(Date.now() - 12 * HOUR_MS),
            createdById: '00000000-0000-4000-8000-000000000001',
            approvedById: '00000000-0000-4000-8000-000000000001',
            approvedAt: new Date(Date.now() - 14 * HOUR_MS),
            paidById: '00000000-0000-4000-8000-000000000001',
            items: {
              create: {
                paymentId: alloc.paymentId,
                paymentAllocationId: alloc.id,
                amountMinor: alloc.providerNetMinor,
              },
            },
          },
        });
        await tx.ledgerEntry.create({
          data: {
            sourceType: 'payout',
            sourceId: payout.id,
            memo: `Payout ${payout.publicRef} settled (SANDBOX)`,
            lines: {
              create: [
                {
                  account: 'PROVIDER_PAYABLE',
                  providerId: alloc.providerId!,
                  debitMinor: alloc.providerNetMinor,
                  creditMinor: 0,
                  currency: alloc.currency,
                },
                {
                  account: 'PAYOUTS_CLEARING',
                  providerId: null,
                  debitMinor: 0,
                  creditMinor: alloc.providerNetMinor,
                  currency: alloc.currency,
                },
              ],
            },
          },
        });
      });
    }
  }
}

async function recordBalancedChargeLedger(
  prisma: PrismaClient,
  paymentId: string,
  providerId: string,
  listingType: ListingType,
  grossMinor: number,
  memo: string,
): Promise<void> {
  const existing = await prisma.paymentAllocation.findFirst({
    where: { paymentId },
    select: { id: true },
  });
  if (existing || grossMinor <= 0) return;

  const rateBps = 1000; // 10%
  const commissionMinor = Math.round((grossMinor * rateBps) / 10_000);
  const providerNetMinor = grossMinor - commissionMinor;

  await prisma.$transaction(async (tx) => {
    await tx.paymentAllocation.create({
      data: {
        paymentId,
        providerId,
        listingType,
        rateBps,
        grossMinor,
        commissionMinor,
        providerNetMinor,
        currency: 'BDT',
      },
    });
    await tx.ledgerEntry.create({
      data: {
        sourceType: 'payment',
        sourceId: paymentId,
        memo,
        lines: {
          create: [
            {
              account: 'GATEWAY_CLEARING',
              providerId: null,
              debitMinor: grossMinor,
              creditMinor: 0,
              currency: 'BDT',
            },
            {
              account: 'COMMISSION_REVENUE',
              providerId: null,
              debitMinor: 0,
              creditMinor: commissionMinor,
              currency: 'BDT',
            },
            {
              account: 'PROVIDER_PAYABLE',
              providerId,
              debitMinor: 0,
              creditMinor: providerNetMinor,
              currency: 'BDT',
            },
          ],
        },
      },
    });
  });
}

async function seedExtraHelpItems(
  prisma: PrismaClient,
  activity: any,
  destIdBySlug: Map<string, string>,
  spotIdByKey: Map<string, string>,
): Promise<void> {
  const now = Date.now();
  for (const lf of activity.extraLostFound ?? []) {
    const exists = await prisma.lostFoundItem.findUnique({
      where: { id: lf.id },
      select: { id: true },
    });
    if (exists) continue;
    const destinationId = destIdBySlug.get(lf.destinationSlug);
    if (!destinationId) continue;
    const spotId = spotIdByKey.get(`${lf.destinationSlug}:${lf.spotSlug}`) ?? null;
    const occurredTo = new Date(now - lf.hoursAgo * HOUR_MS);
    await prisma.lostFoundItem.create({
      data: {
        id: lf.id,
        publicRef: lf.publicRef,
        kind: lf.kind as LostFoundKind,
        destinationId,
        spotId,
        category: lf.category as LostFoundCategory,
        title: lf.title,
        publicDescription: lf.publicDescription,
        privateDetails: lf.privateDetails,
        occurredFrom: new Date(occurredTo.getTime() - 2 * HOUR_MS),
        occurredTo,
        reportedById: lf.reportedById,
        storageLocation: lf.storageLocation ?? null,
        status: 'OPEN',
        expiresAt: new Date(now + 29 * DAY_MS),
        receivedAt: occurredTo,
        receivedById: lf.reportedById,
        questions: lf.questions
          ? {
              create: lf.questions.map(([q, a]: [string, string], idx: number) => ({
                question: q,
                answerHash: hashLostFoundAnswer(lf.id, a),
                sortOrder: idx,
              })),
            }
          : undefined,
      },
    });
  }

  for (const cmp of activity.extraComplaints ?? []) {
    const exists = await prisma.complaint.findUnique({
      where: { id: cmp.id },
      select: { id: true },
    });
    if (exists) continue;
    const destinationId = destIdBySlug.get(cmp.destinationSlug);
    if (!destinationId) continue;
    const spotId = spotIdByKey.get(`${cmp.destinationSlug}:${cmp.spotSlug}`) ?? null;
    const createdAt = new Date(now - cmp.hoursAgo * HOUR_MS);
    await prisma.complaint.create({
      data: {
        id: cmp.id,
        publicRef: cmp.publicRef,
        touristId: cmp.touristId,
        destinationId,
        spotId,
        category: cmp.category as ComplaintCategory,
        description: cmp.description,
        status: cmp.status as ComplaintStatus,
        assignedToId: cmp.assignedToId ?? null,
        acknowledgeDueAt: new Date(createdAt.getTime() + 2 * HOUR_MS),
        acknowledgedAt: cmp.acknowledgedHoursAgo
          ? new Date(now - cmp.acknowledgedHoursAgo * HOUR_MS)
          : null,
        createdAt,
        events: {
          create: [
            {
              actorId: cmp.touristId,
              action: 'CREATED',
              visibleToTourist: true,
              fromStatus: null,
              toStatus: 'OPEN',
              createdAt,
            },
            ...(cmp.acknowledgedHoursAgo
              ? [
                  {
                    actorId: cmp.assignedToId ?? null,
                    action: 'ACKNOWLEDGED' as const,
                    visibleToTourist: true,
                    fromStatus: 'OPEN' as const,
                    toStatus: 'ACKNOWLEDGED' as const,
                    createdAt: new Date(now - cmp.acknowledgedHoursAgo * HOUR_MS),
                  },
                ]
              : []),
          ],
        },
      },
    });
  }
}

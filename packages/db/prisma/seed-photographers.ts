import { createHash, scryptSync } from 'node:crypto';
import type { PrismaClient } from '../src/index';

interface PhotographerSeed {
  userId: string;
  userName: string;
  email: string;
  providerId: string;
  publicId: string;
  destinationSlug: string;
  spotSlug: string;
  style: string;
  styles: string[];
  rating: number;
  reviewCount: number;
  responseMinutes: number;
  coverImage: string;
  secondaryImage: string;
  bio: string;
  specialty: string;
  languages: string[];
  bookingMode: 'INSTANT_BOOK' | 'REQUEST_ONLY';
}

const PHOTOGRAPHERS: PhotographerSeed[] = [
  {
    userId: '00000000-0000-4000-8000-000000000008',
    userName: 'Rafi Hasan',
    email: 'rafi@coastline.demo',
    providerId: '50000000-0000-4000-8000-000000000002',
    publicId: 'rafi',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'laboni-beach',
    style: 'Couple',
    styles: ['Couple', 'Solo'],
    rating: 4.9,
    reviewCount: 126,
    responseMinutes: 10,
    coverImage: 'coxs_laboni',
    secondaryImage: 'coxs_beach_waves',
    bio: 'Easygoing beach walks, candid moments and the last light of the day. I help you feel comfortable in front of the camera.',
    specialty: 'Sunset storyteller',
    languages: ['Bangla', 'English'],
    bookingMode: 'INSTANT_BOOK',
  },
  {
    userId: '00000000-0000-4000-8000-000000000009',
    userName: 'Nila Rahman',
    email: 'nila@coastline.demo',
    providerId: '50000000-0000-4000-8000-000000000003',
    publicId: 'nila',
    destinationSlug: 'coxs-bazar',
    spotSlug: 'inani-beach',
    style: 'Family',
    styles: ['Family', 'Couple'],
    rating: 4.9,
    reviewCount: 84,
    responseMinutes: 15,
    coverImage: 'coxs_inani',
    secondaryImage: 'coxs_himchari_coast',
    bio: 'Unhurried sessions for families, big and small. A little exploring, a little laughter, and photographs that feel like you.',
    specialty: 'Made for family memories',
    languages: ['Bangla', 'English'],
    bookingMode: 'REQUEST_ONLY',
  },
  {
    userId: '00000000-0000-4000-8000-000000000010',
    userName: 'Arif Chowdhury',
    email: 'arif@coastline.demo',
    providerId: '50000000-0000-4000-8000-000000000004',
    publicId: 'arif',
    destinationSlug: 'sylhet',
    spotSlug: 'jaflong',
    style: 'Solo',
    styles: ['Solo', 'Couple'],
    rating: 4.8,
    reviewCount: 67,
    responseMinutes: 20,
    coverImage: 'sylhet_tea',
    secondaryImage: 'sylhet_jaflong',
    bio: 'Tea gardens, quiet trails and natural portraits. Let’s find a beautiful corner of Sylhet for your story.',
    specialty: 'A different perspective',
    languages: ['Bangla', 'English', 'Hindi'],
    bookingMode: 'INSTANT_BOOK',
  },
  {
    userId: '00000000-0000-4000-8000-000000000011',
    userName: 'Sami Ahmed',
    email: 'sami@coastline.demo',
    providerId: '50000000-0000-4000-8000-000000000005',
    publicId: 'sami',
    destinationSlug: 'rangamati',
    spotSlug: 'kaptai-lake',
    style: 'Drone',
    styles: ['Drone', 'Couple'],
    rating: 4.8,
    reviewCount: 52,
    responseMinutes: 25,
    coverImage: 'rangamati_kaptai_lake',
    secondaryImage: 'rangamati_kaptai_islands',
    bio: 'Lakeside portraits and aerial compositions inspired by the hills. Drone sessions are subject to location permission and weather.',
    specialty: 'Stories from the hills',
    languages: ['Bangla', 'English'],
    bookingMode: 'REQUEST_ONLY',
  },
];

const PACKAGE_TEMPLATES = [
  {
    code: 'story',
    name: 'A little beach story',
    priceUnit: 'PER_PACKAGE' as const,
    unitPriceMinor: 10000,
    includedCount: 20,
    extraUnitPriceMinor: 500,
    durationMinutes: 30,
    deliveryHours: 24,
    format: 'Edited JPEG',
  },
  {
    code: 'keepers',
    name: 'Just your favourites',
    priceUnit: 'PER_PHOTO' as const,
    unitPriceMinor: 500,
    includedCount: 20,
    extraUnitPriceMinor: 500,
    durationMinutes: 30,
    deliveryHours: 24,
    format: 'Edited JPEG',
  },
  {
    code: 'hour',
    name: 'Take your time',
    priceUnit: 'PER_HOUR' as const,
    unitPriceMinor: 150000,
    includedCount: 40,
    extraUnitPriceMinor: 0,
    durationMinutes: 60,
    deliveryHours: 48,
    format: 'Edited JPEG + RAW',
  },
];

const PORTFOLIO_KEYS = [
  'coxs_laboni',
  'coxs_beach_waves',
  'coxs_inani',
  'coxs_sugandha',
  'coxs_kolatoli',
  'coxs_himchari_coast',
];

export async function seedPhotographers(prisma: PrismaClient): Promise<void> {
  const destinations = await prisma.destination.findMany({
    select: { id: true, slug: true },
  });
  const destBySlug = new Map(destinations.map((d) => [d.slug, d.id]));

  const spots = await prisma.spot.findMany({
    select: { id: true, destinationId: true, slug: true },
  });
  const spotByDestAndSlug = new Map(spots.map((s) => [`${s.destinationId}:${s.slug}`, s.id]));

  for (const p of PHOTOGRAPHERS) {
    const destinationId = destBySlug.get(p.destinationSlug);
    if (!destinationId) {
      throw new Error(`Destination not found for photographer seed: ${p.destinationSlug}`);
    }
    const spotId = spotByDestAndSlug.get(`${destinationId}:${p.spotSlug}`) ?? null;

    const username = p.publicId;
    const salt = createHash('sha256')
      .update(`coastline-seed-salt:${username}`)
      .digest('hex')
      .slice(0, 32);
    const passwordHash = `scrypt$${salt}$${scryptSync('Coastline123!', salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')}`;
    await prisma.user.upsert({
      where: { id: p.userId },
      update: {
        username,
        name: p.userName,
        email: p.email,
        role: 'PROVIDER',
        isActive: true,
        passwordHash,
      },
      create: {
        id: p.userId,
        username,
        name: p.userName,
        email: p.email,
        role: 'PROVIDER',
        isActive: true,
        passwordHash,
      },
    });

    await prisma.provider.upsert({
      where: { id: p.providerId },
      update: { name: p.userName, destinationId, status: 'APPROVED' },
      create: {
        id: p.providerId,
        publicId: `PRV-PH-${p.providerId.slice(-4).toUpperCase()}`,
        name: p.userName,
        destinationId,
        status: 'APPROVED',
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
        rating: p.rating,
        reviewCount: p.reviewCount,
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
        rating: p.rating,
        reviewCount: p.reviewCount,
        coverImage: p.coverImage,
        secondaryImage: p.secondaryImage,
        portfolioKeys: PORTFOLIO_KEYS,
        isPublished: true,
      },
    });

    for (const [index, tpl] of PACKAGE_TEMPLATES.entries()) {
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

  // Clear disposable demo jobs/requests and seed one open quote request in Cox's Bazar
  await prisma.photoJob.deleteMany();
  await prisma.quoteRequest.deleteMany();

  const coxsId = destBySlug.get('coxs-bazar');
  if (coxsId) {
    const laboniId = spotByDestAndSlug.get(`${coxsId}:laboni-beach`) ?? null;
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await prisma.quoteRequest.create({
      data: {
        publicRef: 'REQ-DEMO-001',
        touristId: '00000000-0000-4000-8000-000000000002', // Rafiq Hasan (TOURIST)
        destinationId: coxsId,
        spotId: laboniId,
        shootDate: tomorrow,
        timeWindow: '16:30 – 17:30 (Golden hour)',
        partySize: '2 people',
        style: 'Couple',
        expectedCount: 20,
        budgetMinor: 15000,
        notes: 'Sunset portraits near Laboni Beach.',
        bidsCloseAt: new Date(Date.now() + 18 * 60 * 60 * 1000),
        status: 'OPEN',
      },
    });
  }
}

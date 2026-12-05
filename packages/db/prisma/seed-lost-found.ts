/**
 * Synthetic lost-and-found demo data for Cox's Bazar (WP-21). Items are created
 * once by their fixed ids and left alone on later runs, so demo claims and
 * handovers made in the app are not overwritten.
 *
 * Demo verification answers (synthetic, for walking through a claim):
 * - LF-SEED0001 Black Xiaomi phone: "black", "sunset"
 * - LF-SEED0002 Brown leather wallet: "brown", "city bank"
 * - LF-SEED0003 Child's blue sandal: "blue", "dolphin"
 */
import { createHmac } from 'node:crypto';
import process from 'node:process';
import type { LostFoundCategory, LostFoundKind, PrismaClient } from '../src/index';
import { COXS_BAZAR_ID, PROVIDERS } from './seed-places';

const DESK_USER = '00000000-0000-4000-8000-000000000007';
const RAFIQ = '00000000-0000-4000-8000-000000000002';
const NUSRAT = '00000000-0000-4000-8000-000000000003';
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** Same normalisation and HMAC as the API (`apps/api/src/modules/help/lost-found.rules.ts`). */
function hashAnswer(itemId: string, answer: string): string {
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

interface ItemSeed {
  id: string;
  publicRef: string;
  kind: LostFoundKind;
  spotSlug: string;
  category: LostFoundCategory;
  title: string;
  publicDescription: string;
  privateDetails: string;
  hoursAgo: number;
  reportedById: string;
  providerId?: string;
  storageLocation?: string;
  questions?: Array<[string, string]>;
}

const ITEMS: ItemSeed[] = [
  {
    id: '71000000-0000-4000-8000-000000000001',
    publicRef: 'LF-SEED0001',
    kind: 'FOUND',
    spotSlug: 'laboni-beach',
    category: 'PHONE',
    title: 'Black Xiaomi phone',
    publicDescription: 'Smartphone found on the sand near the Laboni beach entrance.',
    privateDetails: 'Black rubber case, cracked top-right corner, sunset photo on the lock screen.',
    hoursAgo: 20,
    reportedById: DESK_USER,
    storageLocation: 'Laboni desk, locker 3',
    questions: [
      ['What colour is the phone case?', 'black'],
      ['What picture is on the lock screen?', 'sunset'],
    ],
  },
  {
    id: '71000000-0000-4000-8000-000000000002',
    publicRef: 'LF-SEED0002',
    kind: 'FOUND',
    spotSlug: 'kolatoli-beach',
    category: 'WALLET',
    title: 'Brown leather wallet',
    publicDescription: 'Wallet left at a table at a Kolatoli restaurant.',
    privateDetails: 'Brown bifold, one City Bank debit card, about Tk 600 in cash.',
    hoursAgo: 30,
    reportedById: '00000000-0000-4000-8000-000000000005',
    providerId: PROVIDERS[0]!.id,
    storageLocation: 'Sea Breeze Dining, cashier drawer',
    questions: [
      ['What colour is the wallet?', 'brown'],
      ['Which bank is the card from?', 'City Bank'],
    ],
  },
  {
    id: '71000000-0000-4000-8000-000000000003',
    publicRef: 'LF-SEED0003',
    kind: 'FOUND',
    spotSlug: 'sugandha-beach',
    category: 'CHILD_ITEM',
    title: "Child's sandal",
    publicDescription: 'One small sandal found by the lifeguard post at Sugandha.',
    privateDetails: 'Blue, left foot, dolphin print on the strap.',
    hoursAgo: 8,
    reportedById: DESK_USER,
    storageLocation: 'Sugandha desk, shelf 1',
    questions: [
      ['What colour is the sandal?', 'blue'],
      ['What animal is printed on it?', 'dolphin'],
    ],
  },
  {
    id: '71000000-0000-4000-8000-000000000004',
    publicRef: 'LF-SEED0004',
    kind: 'LOST',
    spotSlug: 'laboni-beach',
    category: 'PHONE',
    title: 'Black Xiaomi phone',
    publicDescription: 'Lost my phone on Laboni beach in the afternoon.',
    privateDetails: 'Black case with a crack in the corner.',
    hoursAgo: 22,
    reportedById: RAFIQ,
  },
  {
    id: '71000000-0000-4000-8000-000000000005',
    publicRef: 'LF-SEED0005',
    kind: 'LOST',
    spotSlug: 'kolatoli-beach',
    category: 'KEYS',
    title: 'Hotel room key',
    publicDescription: 'Room key on a wooden tag, lost walking along Kolatoli.',
    privateDetails: 'Wooden tag with the room number.',
    hoursAgo: 5,
    reportedById: NUSRAT,
  },
];

export async function seedLostFound(prisma: PrismaClient): Promise<void> {
  const now = Date.now();
  const spots = await prisma.spot.findMany({
    where: { destinationId: COXS_BAZAR_ID },
    select: { id: true, slug: true },
  });
  const spotId = new Map(spots.map((spot) => [spot.slug, spot.id]));

  for (const seed of ITEMS) {
    const exists = await prisma.lostFoundItem.findUnique({
      where: { id: seed.id },
      select: { id: true },
    });
    if (exists) continue;
    const occurredTo = new Date(now - seed.hoursAgo * HOUR_MS);
    await prisma.lostFoundItem.create({
      data: {
        id: seed.id,
        publicRef: seed.publicRef,
        kind: seed.kind,
        destinationId: COXS_BAZAR_ID,
        spotId: spotId.get(seed.spotSlug) ?? null,
        category: seed.category,
        title: seed.title,
        publicDescription: seed.publicDescription,
        privateDetails: seed.privateDetails,
        occurredFrom: new Date(occurredTo.getTime() - 2 * HOUR_MS),
        occurredTo,
        reportedById: seed.reportedById,
        providerId: seed.providerId ?? null,
        storageLocation: seed.storageLocation ?? null,
        status: 'OPEN',
        expiresAt: new Date(now + 29 * DAY_MS),
        receivedAt: seed.kind === 'FOUND' ? occurredTo : null,
        receivedById: seed.kind === 'FOUND' && !seed.providerId ? seed.reportedById : null,
        questions: seed.questions
          ? {
              create: seed.questions.map(([question, answer], sortOrder) => ({
                question,
                answerHash: hashAnswer(seed.id, answer),
                sortOrder,
              })),
            }
          : undefined,
      },
    });
  }

  // Rafiq's lost phone and the phone found at Laboni: a suggestion for the desk.
  await prisma.lostFoundMatch.upsert({
    where: {
      lostItemId_foundItemId: {
        lostItemId: '71000000-0000-4000-8000-000000000004',
        foundItemId: '71000000-0000-4000-8000-000000000001',
      },
    },
    update: {},
    create: {
      lostItemId: '71000000-0000-4000-8000-000000000004',
      foundItemId: '71000000-0000-4000-8000-000000000001',
      score: 92,
    },
  });
}

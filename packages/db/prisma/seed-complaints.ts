/**
 * Synthetic complaint demo data for Cox's Bazar (WP-22). Complaints are
 * created once by their fixed ids and left alone on later runs, so demo
 * transitions made in the app are not overwritten. History rows are
 * append-only in the database, so they are only ever inserted with their
 * complaint.
 *
 * - CMP-SEED0001 Rafiq, overcharging on sunbed booking SEED-001: OPEN.
 * - CMP-SEED0002 Rafiq, safety at Laboni: ESCALATED with an internal reason.
 * - CMP-SEED0003 Nusrat, cleanliness at Kolatoli: RESOLVED with a public note.
 */
import type {
  ComplaintAction,
  ComplaintCategory,
  ComplaintStatus,
  PrismaClient,
} from '../src/index';
import { COXS_BAZAR_ID } from './seed-places';

const ADMIN = '00000000-0000-4000-8000-000000000001';
const RAFIQ = '00000000-0000-4000-8000-000000000002';
const NUSRAT = '00000000-0000-4000-8000-000000000003';
const DESK_USER = '00000000-0000-4000-8000-000000000007';
const HOUR_MS = 3_600_000;

interface EventSeed {
  hoursAgo: number;
  actorId: string | null;
  action: ComplaintAction;
  note?: string;
  visibleToTourist: boolean;
  from: ComplaintStatus | null;
  to: ComplaintStatus | null;
}

interface ComplaintSeed {
  id: string;
  publicRef: string;
  touristId: string;
  spotSlug: string;
  bookingRef?: string;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  hoursAgo: number;
  assignedToId?: string;
  acknowledgedHoursAgo?: number;
  escalatedHoursAgo?: number;
  resolvedHoursAgo?: number;
  events: EventSeed[];
}

const COMPLAINTS: ComplaintSeed[] = [
  {
    id: '73000000-0000-4000-8000-000000000001',
    publicRef: 'CMP-SEED0001',
    touristId: RAFIQ,
    spotSlug: 'kolatoli-beach',
    bookingRef: 'SEED-001',
    category: 'OVERCHARGING',
    description:
      'The attendant asked for an extra Tk 200 per sunbed on top of my booking, saying the app price was old.',
    status: 'OPEN',
    hoursAgo: 1,
    events: [
      {
        hoursAgo: 1,
        actorId: RAFIQ,
        action: 'CREATED',
        visibleToTourist: true,
        from: null,
        to: 'OPEN',
      },
    ],
  },
  {
    id: '73000000-0000-4000-8000-000000000002',
    publicRef: 'CMP-SEED0002',
    touristId: RAFIQ,
    spotSlug: 'laboni-beach',
    category: 'SAFETY',
    description:
      'A jet ski was driven very close to swimmers near the Laboni entrance with no one stopping it.',
    status: 'ESCALATED',
    hoursAgo: 26,
    acknowledgedHoursAgo: 25,
    escalatedHoursAgo: 24,
    events: [
      {
        hoursAgo: 26,
        actorId: RAFIQ,
        action: 'CREATED',
        visibleToTourist: true,
        from: null,
        to: 'OPEN',
      },
      {
        hoursAgo: 25,
        actorId: DESK_USER,
        action: 'ACKNOWLEDGED',
        visibleToTourist: true,
        from: 'OPEN',
        to: 'ACKNOWLEDGED',
      },
      {
        hoursAgo: 24,
        actorId: DESK_USER,
        action: 'ESCALATED',
        visibleToTourist: true,
        from: 'ACKNOWLEDGED',
        to: 'ESCALATED',
      },
      {
        hoursAgo: 24,
        actorId: DESK_USER,
        action: 'NOTE',
        note: 'Same operator reported twice this week. Needs a decision from operations on the listing.',
        visibleToTourist: false,
        from: 'ESCALATED',
        to: 'ESCALATED',
      },
    ],
  },
  {
    id: '73000000-0000-4000-8000-000000000003',
    publicRef: 'CMP-SEED0003',
    touristId: NUSRAT,
    spotSlug: 'kolatoli-beach',
    category: 'CLEANLINESS',
    description: 'Rubbish bins beside the Kolatoli sunbeds were overflowing all afternoon.',
    status: 'RESOLVED',
    hoursAgo: 50,
    assignedToId: DESK_USER,
    acknowledgedHoursAgo: 49,
    resolvedHoursAgo: 30,
    events: [
      {
        hoursAgo: 50,
        actorId: NUSRAT,
        action: 'CREATED',
        visibleToTourist: true,
        from: null,
        to: 'OPEN',
      },
      {
        hoursAgo: 49,
        actorId: DESK_USER,
        action: 'ACKNOWLEDGED',
        visibleToTourist: true,
        from: 'OPEN',
        to: 'ACKNOWLEDGED',
      },
      {
        hoursAgo: 48,
        actorId: DESK_USER,
        action: 'NOTE',
        note: 'Called the beach point operator; pickup rota was missed.',
        visibleToTourist: false,
        from: 'ACKNOWLEDGED',
        to: 'IN_PROGRESS',
      },
      {
        hoursAgo: 30,
        actorId: DESK_USER,
        action: 'RESOLVED',
        note: 'The operator has added an evening bin collection at Kolatoli. Thank you for telling us.',
        visibleToTourist: true,
        from: 'IN_PROGRESS',
        to: 'RESOLVED',
      },
    ],
  },
];

export async function seedComplaints(prisma: PrismaClient): Promise<void> {
  const now = Date.now();
  const at = (hoursAgo: number) => new Date(now - hoursAgo * HOUR_MS);
  const spots = await prisma.spot.findMany({
    where: { destinationId: COXS_BAZAR_ID },
    select: { id: true, slug: true },
  });
  const spotId = new Map(spots.map((spot) => [spot.slug, spot.id]));

  for (const seed of COMPLAINTS) {
    const exists = await prisma.complaint.findUnique({
      where: { id: seed.id },
      select: { id: true },
    });
    if (exists) continue;
    const booking = seed.bookingRef
      ? await prisma.order.findUnique({
          where: { publicRef: seed.bookingRef },
          select: { publicRef: true, touristId: true },
        })
      : null;
    await prisma.complaint.create({
      data: {
        id: seed.id,
        publicRef: seed.publicRef,
        touristId: seed.touristId,
        destinationId: COXS_BAZAR_ID,
        spotId: spotId.get(seed.spotSlug) ?? null,
        // Only link the booking when it exists and belongs to the same tourist.
        bookingRef: booking?.touristId === seed.touristId ? booking.publicRef : null,
        category: seed.category,
        description: seed.description,
        status: seed.status,
        assignedToId: seed.assignedToId ?? null,
        acknowledgeDueAt: new Date(at(seed.hoursAgo).getTime() + 2 * HOUR_MS),
        acknowledgedAt:
          seed.acknowledgedHoursAgo !== undefined ? at(seed.acknowledgedHoursAgo) : null,
        escalatedAt: seed.escalatedHoursAgo !== undefined ? at(seed.escalatedHoursAgo) : null,
        resolvedAt: seed.resolvedHoursAgo !== undefined ? at(seed.resolvedHoursAgo) : null,
        createdAt: at(seed.hoursAgo),
        events: {
          create: seed.events.map((event) => ({
            actorId: event.actorId,
            action: event.action,
            note: event.note ?? null,
            visibleToTourist: event.visibleToTourist,
            fromStatus: event.from,
            toStatus: event.to,
            createdAt: at(event.hoursAgo),
          })),
        },
      },
    });
    await prisma.auditEvent.create({
      data: {
        actorUserId: ADMIN,
        action: 'complaint.seeded',
        entityType: 'complaint',
        entityId: seed.id,
        details: { ref: seed.publicRef, status: seed.status },
      },
    });
  }
}

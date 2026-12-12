import { Injectable } from '@nestjs/common';
import type {
  AdminPlatformOverviewDto,
  CancellationPolicyDto,
  DeskLookupDto,
  PaymentMethod,
  ListingType,
  PortalBookingEngine,
  ProviderDashboardDto,
  UnifiedPortalBookingDto,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { conflict, forbidden, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { dhakaDateKey, isDateKey } from '../../common/time/dhaka';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import { OrdersService, PLACED_ORDER_STATUSES } from '../bookings/orders.service';
import { serializePayment } from '../bookings/orders.serializer';
import { TicketService } from '../bookings/ticket.service';
import {
  FoodOrdersService,
  PLACED_FOOD_ORDER_STATUSES,
} from '../dining/delivery/food-orders.service';
import { PLACED_RESERVATION_STATUSES } from '../dining/reservations/reservations.service';
import { ReservationsService } from '../dining/reservations/reservations.service';
import { PLACED_OFFERING_BOOKING_STATUSES } from '../offerings/offerings.service';
import { PaymentsService } from '../payments/payments.service';
import type { PortalBookingsQueryDto } from './dto/portals.dto';
import { WorkspaceScopeService } from './workspace-scope.service';

function dateRangeUtc(dateKey: string): { start: Date; end: Date } {
  const start = new Date(`${dateKey}T00:00:00+06:00`);
  const end = new Date(start.getTime() + 86_400_000);
  return { start, end };
}

function toDhakaDateKey(d: Date): string {
  return dhakaDateKey(d);
}

@Injectable()
export class PortalBookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: WorkspaceScopeService,
    private readonly orders: OrdersService,
    private readonly reservations: ReservationsService,
    private readonly foodOrders: FoodOrdersService,
    private readonly payments: PaymentsService,
    private readonly tickets: TicketService,
    private readonly audit: AuditService,
  ) {}

  async getAdminPlatformOverview(date?: string): Promise<AdminPlatformOverviewDto> {
    const dateKey = date && isDateKey(date) ? date : dhakaDateKey();
    const { start, end } = dateRangeUtc(dateKey);
    const now = new Date();

    const [
      bookings,
      chargesToday,
      refundsToday,
      activeProviders,
      pendingProviderApprovals,
      pendingListingReviews,
      pendingRevisions,
      disputedPhotoJobs,
      disputedRideJobs,
      activeAlerts,
      destinations,
    ] = await Promise.all([
      this.listUnifiedBookings(
        { id: 'system', username: 'system', name: 'Admin', email: null, role: 'ADMIN' },
        'admin',
        { date: dateKey },
      ),
      this.prisma.payment.aggregate({
        where: { type: 'CHARGE', status: 'SUCCEEDED', createdAt: { gte: start, lt: end } },
        _sum: { amountMinor: true },
      }),
      this.prisma.payment.aggregate({
        where: { type: 'REFUND', status: 'SUCCEEDED', createdAt: { gte: start, lt: end } },
        _sum: { amountMinor: true },
      }),
      this.prisma.provider.count({ where: { status: 'APPROVED' } }),
      this.prisma.provider.count({ where: { status: { in: ['APPLIED', 'CHANGES_REQUESTED'] } } }),
      this.prisma.listing.count({ where: { status: 'PENDING_REVIEW' } }),
      this.prisma.listingRevision.count({ where: { status: 'PENDING' } }),
      this.prisma.photoJob.count({ where: { status: 'DISPUTED' } }),
      this.prisma.rideJob.count({ where: { status: 'DISPUTED' } }),
      this.prisma.spotAlert.count({
        where: { startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      }),
      this.prisma.destination.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          _count: { select: { spots: true, providers: true } },
          listings: { where: { status: 'ACTIVE' }, select: { id: true } },
          alerts: {
            where: { startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
            select: { id: true },
          },
        },
      }),
    ]);

    const engines: PortalBookingEngine[] = [
      'SUNBED',
      'STAY',
      'TABLE',
      'FOOD',
      'OFFERING',
      'PHOTO_JOB',
      'RIDE_JOB',
    ];
    const byEngine = engines.map((engine) => {
      const matching = bookings.filter((b) => b.engine === engine && b.status !== 'CANCELLED');
      return {
        engine,
        bookingsCount: matching.length,
        grossMinor: matching.reduce((sum, b) => sum + b.totalMinor, 0),
      };
    });

    return {
      date: dateKey,
      currency: 'BDT',
      paymentProvider: 'SANDBOX',
      totalBookingsToday: bookings.filter((b) => b.status !== 'CANCELLED').length,
      grossRecordedMinor: chargesToday._sum.amountMinor ?? 0,
      refundedMinor: refundsToday._sum.amountMinor ?? 0,
      activeProviders,
      pendingProviderApprovals,
      pendingListingReviews,
      pendingRevisions,
      disputedJobs: disputedPhotoJobs + disputedRideJobs,
      activeAlerts,
      byEngine,
      byDestination: destinations.map((d) => ({
        id: d.id,
        slug: d.slug,
        name: d.name,
        accent: d.accent,
        isActive: d.isActive,
        spotCount: d._count.spots,
        activeListingsCount: d.listings.length,
        providersCount: d._count.providers,
        activeAlertsCount: d.alerts.length,
      })),
    };
  }

  async getProviderDashboard(actor: Actor, date?: string): Promise<ProviderDashboardDto> {
    const dateKey = date && isDateKey(date) ? date : dhakaDateKey();
    const providerIds = await this.scope.providerScope(actor, { includeUnapproved: true });

    const providerRows = await this.prisma.provider.findMany({
      where: providerIds === null ? {} : { id: { in: providerIds } },
      include: {
        serviceTypes: { where: { status: 'APPROVED' }, select: { listingType: true } },
        members:
          actor.role === 'PROVIDER'
            ? { where: { userId: actor.id }, select: { role: true } }
            : false,
      },
      orderBy: { createdAt: 'asc' },
    });

    const approvedIds = providerRows.filter((p) => p.status === 'APPROVED').map((p) => p.id);
    const destIds = Array.from(new Set(providerRows.map((p) => p.destinationId)));
    const ownedTypes = new Set(
      providerRows
        .filter((p) => p.status === 'APPROVED')
        .flatMap((p) => p.serviceTypes.map((st) => st.listingType)),
    );
    const isAdmin = actor.role === 'ADMIN';
    const hasDining = isAdmin || ownedTypes.has('DINING');
    const hasPhoto = isAdmin || ownedTypes.has('PHOTOGRAPHER');
    const hasRide = isAdmin || ownedTypes.has('RIDE');

    const [todayBookings, listingCounts, openKitchenOrders, openPhotoRequests, openRideRequests] =
      await Promise.all([
        this.listUnifiedBookings(actor, 'provider', { date: dateKey }),
        this.prisma.listing.groupBy({
          by: ['status'],
          where: providerIds === null ? {} : { providerId: { in: providerIds } },
          _count: { _all: true },
        }),
        hasDining
          ? this.prisma.foodOrder.count({
              where: {
                status: { in: ['PLACED', 'PREPARING', 'READY'] },
                ...(providerIds === null ? {} : { venue: { providerId: { in: approvedIds } } }),
              },
            })
          : Promise.resolve(0),
        hasPhoto
          ? this.prisma.quoteRequest.count({
              where: {
                status: 'OPEN',
                ...(providerIds === null ? {} : { destinationId: { in: destIds } }),
              },
            })
          : Promise.resolve(0),
        hasRide
          ? this.prisma.rideQuoteRequest.count({
              where: {
                status: 'OPEN',
                ...(providerIds === null ? {} : { destinationId: { in: destIds } }),
              },
            })
          : Promise.resolve(0),
      ]);

    const activeListings = listingCounts.find((g) => g.status === 'ACTIVE')?._count._all ?? 0;
    const pendingReviews =
      (listingCounts.find((g) => g.status === 'PENDING_REVIEW')?._count._all ?? 0) +
      (listingCounts.find((g) => g.status === 'CHANGES_REQUESTED')?._count._all ?? 0);

    const nonCancelled = todayBookings.filter((b) => b.status !== 'CANCELLED');
    const recordedGrossTodayMinor = nonCancelled.reduce((sum, b) => sum + b.totalMinor, 0);

    return {
      date: dateKey,
      currency: 'BDT',
      paymentProvider: 'SANDBOX',
      providers: providerRows.map((p) => ({
        id: p.id,
        publicId: p.publicId,
        name: p.name,
        status: p.status,
        reviewNote: p.reviewNote,
        memberRole:
          actor.role === 'ADMIN'
            ? 'ADMIN'
            : (Array.isArray(p.members) && p.members[0]?.role) || 'STAFF',
        serviceTypes: p.serviceTypes.map((st) => st.listingType),
      })),
      metrics: {
        arrivalsToday: nonCancelled.filter((b) => b.engine !== 'FOOD').length,
        openKitchenOrders,
        activeListings,
        pendingReviews,
        openQuoteRequests: openPhotoRequests + openRideRequests,
        recordedGrossTodayMinor,
      },
      todayArrivals: nonCancelled.slice(0, 20),
    };
  }

  async listUnifiedBookings(
    actor: Actor,
    mode: 'admin' | 'provider' | 'desk',
    query: PortalBookingsQueryDto,
  ): Promise<UnifiedPortalBookingDto[]> {
    const providerScope = mode === 'provider' ? await this.scope.providerScope(actor) : null;
    const deskScope = mode === 'desk' ? await this.scope.deskScope(actor) : null;

    if (mode === 'provider' && providerScope && providerScope.length === 0) return [];
    if (mode === 'desk' && deskScope && deskScope.length === 0) return [];

    const serviceProviders =
      mode === 'provider' && providerScope !== null
        ? await this.prisma.provider.findMany({
            where: { id: { in: providerScope } },
            select: {
              id: true,
              serviceTypes: { where: { status: 'APPROVED' }, select: { listingType: true } },
            },
          })
        : null;
    const providersFor = (type: ListingType) =>
      serviceProviders === null
        ? providerScope
        : serviceProviders
            .filter((p) => p.serviceTypes.some((st) => st.listingType === type))
            .map((p) => p.id);
    let allowedEngines: Set<PortalBookingEngine> | null = null;
    if (mode === 'provider' && actor.role !== 'ADMIN') {
      const types = (await this.scope.approvedServiceTypes(actor)) ?? [];
      allowedEngines = new Set<PortalBookingEngine>();
      for (const t of types) {
        if (t === 'DINING') {
          allowedEngines.add('TABLE');
          allowedEngines.add('FOOD');
        } else if (t === 'STAY') {
          allowedEngines.add('STAY');
        } else if (t === 'SUNBED') {
          allowedEngines.add('SUNBED');
        } else if (t === 'RIDE') {
          allowedEngines.add('RIDE_JOB');
          allowedEngines.add('OFFERING');
        } else if (t === 'PHOTOGRAPHER') {
          allowedEngines.add('PHOTO_JOB');
        } else {
          allowedEngines.add('OFFERING');
        }
      }
      if (query.engine && !allowedEngines.has(query.engine)) {
        throw forbidden(`Your provider account is not approved for ${query.engine} bookings.`);
      }
    }

    const wantEngine = (engine: PortalBookingEngine) => {
      if (allowedEngines && !allowedEngines.has(engine)) return false;
      return !query.engine || query.engine === engine;
    };
    const dateKey = query.date && isDateKey(query.date) ? query.date : undefined;
    const dayRange = dateKey ? dateRangeUtc(dateKey) : null;
    const qLower = query.q?.trim().toLowerCase() || '';

    const results: UnifiedPortalBookingDto[] = [];

    // 1. SUNBED & STAY orders
    if (wantEngine('SUNBED') || wantEngine('STAY')) {
      const orders = await this.prisma.order.findMany({
        where: { status: { in: [...PLACED_ORDER_STATUSES] } },
        orderBy: { placedAt: 'desc' },
        take: 150,
        include: {
          tourist: { select: { id: true, name: true, email: true } },
          payments: { orderBy: { createdAt: 'asc' } },
          items: {
            include: {
              sunbed: {
                include: {
                  beachPoint: {
                    include: {
                      provider: { select: { id: true, name: true } },
                      spot: {
                        include: { destination: { select: { id: true, slug: true, name: true } } },
                      },
                    },
                  },
                },
              },
            },
          },
          hotelBookings: {
            include: {
              hotel: {
                include: {
                  provider: { select: { id: true, name: true } },
                  destination: { select: { id: true, slug: true, name: true } },
                  spot: { select: { name: true } },
                },
              },
            },
          },
        },
      });

      for (const order of orders) {
        const isStay = order.hotelBookings.length > 0;
        const engine: PortalBookingEngine = isStay ? 'STAY' : 'SUNBED';
        if (!wantEngine(engine)) continue;

        const hb = order.hotelBookings[0];
        const oi = order.items[0];
        if (!hb && !oi) continue;

        const destination = hb ? hb.hotel.destination : oi!.sunbed.beachPoint.spot.destination;
        const spotName = hb ? (hb.hotel.spot?.name ?? null) : oi!.sunbed.beachPoint.spot.name;
        const provider = hb ? hb.hotel.provider : oi!.sunbed.beachPoint.provider;

        const destinations = [
          ...order.items.map((i) => i.sunbed.beachPoint.spot.destination.id),
          ...order.hotelBookings.map((b) => b.hotel.destination.id),
        ];
        if (deskScope !== null && !destinations.every((id) => deskScope.includes(id))) continue;
        if (
          providerScope !== null &&
          (!order.items.every(
            (i) =>
              i.sunbed.beachPoint.provider &&
              providersFor('SUNBED')!.includes(i.sunbed.beachPoint.provider.id),
          ) ||
            !order.hotelBookings.every(
              (b) => b.hotel.provider && providersFor('STAY')!.includes(b.hotel.provider.id),
            ))
        )
          continue;

        const rowDateKey = hb ? hb.checkInDate : toDhakaDateKey(oi!.startAt);
        if (dateKey && rowDateKey !== dateKey) continue;

        const hasReserved =
          order.items.some((i) => i.status === 'RESERVED') ||
          order.hotelBookings.some((b) => b.status === 'RESERVED');
        const effectiveStatus =
          order.status === 'CANCELLED' ? 'CANCELLED' : hasReserved ? 'CONFIRMED' : 'CHECKED_IN';

        const payment = order.payments.find((p) => p.type === 'CHARGE') ?? order.payments[0];
        results.push({
          id: order.id,
          publicRef: order.publicRef,
          engine,
          status: effectiveStatus,
          destinationSlug: destination.slug,
          destinationName: destination.name,
          spotName,
          providerId: provider?.id ?? null,
          providerName: provider?.name ?? (hb ? hb.hotelName : oi!.beachPointName),
          title: hb ? hb.hotelName : oi!.beachPointName,
          subtitle: hb
            ? `${hb.roomTypeName} · Room ${hb.roomNumber} (${hb.nights} night${hb.nights === 1 ? '' : 's'})`
            : order.items.map((i) => i.sunbedCode).join(', '),
          tourist: order.tourist,
          dateKey: rowDateKey,
          startsAt: hb ? `${hb.checkInDate}T${hb.checkInTime}:00+06:00` : oi!.startAt.toISOString(),
          endsAt: hb ? `${hb.checkOutDate}T11:00:00+06:00` : oi!.endAt.toISOString(),
          totalMinor: order.totalMinor,
          currency: order.currency.trim(),
          paymentProvider: payment?.provider ?? 'SANDBOX',
          paymentMethod: (payment?.method as PaymentMethod | null) ?? null,
          canCheckIn: order.status === 'CONFIRMED' && hasReserved,
          canCancel: mode !== 'desk' && order.status === 'CONFIRMED',
          canMarkNoShow: false,
          isDisputed: false,
          disputeReason: null,
          createdAt: order.placedAt.toISOString(),
        });
      }
    }

    // 2. TABLE reservations
    if (wantEngine('TABLE')) {
      const reservations = await this.prisma.tableReservation.findMany({
        where: {
          status: { in: [...PLACED_RESERVATION_STATUSES] },
          ...(dayRange ? { startAt: { gte: dayRange.start, lt: dayRange.end } } : {}),
          ...(deskScope !== null ? { venue: { destinationId: { in: deskScope } } } : {}),
          ...(providerScope !== null
            ? { venue: { providerId: { in: providersFor('DINING')! } } }
            : {}),
        },
        orderBy: { startAt: 'desc' },
        take: 150,
        include: {
          tourist: { select: { id: true, name: true, email: true } },
          payments: { orderBy: { createdAt: 'asc' } },
          venue: {
            include: {
              destination: { select: { slug: true, name: true } },
              spot: { select: { name: true } },
              provider: { select: { id: true, name: true } },
            },
          },
        },
      });
      for (const r of reservations) {
        const payment = r.payments.find((p) => p.type === 'CHARGE') ?? r.payments[0];
        results.push({
          id: r.id,
          publicRef: r.publicRef,
          engine: 'TABLE',
          status: r.status,
          destinationSlug: r.venue.destination.slug,
          destinationName: r.venue.destination.name,
          spotName: r.venue.spot?.name ?? null,
          providerId: r.venue.provider?.id ?? null,
          providerName: r.venue.provider?.name ?? r.venueName,
          title: r.venueName,
          subtitle: `Table ${r.tableCode} · ${r.partySize} guests`,
          tourist: r.tourist,
          dateKey: toDhakaDateKey(r.startAt),
          startsAt: r.startAt.toISOString(),
          endsAt: r.endAt.toISOString(),
          totalMinor: r.depositMinor,
          currency: r.currency.trim(),
          paymentProvider: payment?.provider ?? 'SANDBOX',
          paymentMethod: (payment?.method as PaymentMethod | null) ?? null,
          canCheckIn: r.status === 'CONFIRMED',
          canCancel: mode !== 'desk' && r.status === 'CONFIRMED',
          canMarkNoShow: false,
          isDisputed: false,
          disputeReason: null,
          createdAt: r.placedAt.toISOString(),
        });
      }
    }

    // 3. FOOD orders (admin & provider only; desk doesn't run kitchen)
    if (wantEngine('FOOD') && mode !== 'desk') {
      const food = await this.prisma.foodOrder.findMany({
        where: {
          status: { in: [...PLACED_FOOD_ORDER_STATUSES] },
          ...(dayRange ? { placedAt: { gte: dayRange.start, lt: dayRange.end } } : {}),
          ...(providerScope !== null
            ? { venue: { providerId: { in: providersFor('DINING')! } } }
            : {}),
        },
        orderBy: { placedAt: 'desc' },
        take: 150,
        include: {
          tourist: { select: { id: true, name: true, email: true } },
          payments: { orderBy: { createdAt: 'asc' } },
          items: true,
          venue: {
            include: {
              destination: { select: { slug: true, name: true } },
              spot: { select: { name: true } },
              provider: { select: { id: true, name: true } },
            },
          },
        },
      });
      for (const f of food) {
        const payment = f.payments.find((p) => p.type === 'CHARGE') ?? f.payments[0];
        results.push({
          id: f.id,
          publicRef: f.publicRef,
          engine: 'FOOD',
          status: f.status,
          destinationSlug: f.venue.destination.slug,
          destinationName: f.venue.destination.name,
          spotName: f.venue.spot?.name ?? f.beachPointName ?? f.venueName,
          providerId: f.venue.provider?.id ?? null,
          providerName: f.venue.provider?.name ?? f.venueName,
          title: f.tableCode
            ? `${f.venueName} · Table ${f.tableCode}`
            : `${f.venueName} · Sunbed ${f.sunbedCode}`,
          subtitle: f.items.map((i) => `${i.quantity}× ${i.itemName}`).join(', '),
          tourist: f.tourist,
          dateKey: toDhakaDateKey(f.placedAt),
          startsAt: f.placedAt.toISOString(),
          endsAt: null,
          totalMinor: f.totalMinor,
          currency: f.currency.trim(),
          paymentProvider: payment?.provider ?? 'SANDBOX',
          paymentMethod: (payment?.method as PaymentMethod | null) ?? null,
          canCheckIn: false,
          canCancel: f.status === 'PLACED',
          canMarkNoShow: false,
          isDisputed: false,
          disputeReason: null,
          createdAt: f.placedAt.toISOString(),
        });
      }
    }

    // 4. Generic OFFERING bookings (ACT-*)
    if (wantEngine('OFFERING')) {
      const bookings = await this.prisma.offeringBooking.findMany({
        where: {
          status: { in: [...PLACED_OFFERING_BOOKING_STATUSES] },
          ...(deskScope !== null ? { destinationId: { in: deskScope } } : {}),
          ...(providerScope !== null ? { providerId: { in: providerScope } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
        include: {
          tourist: { select: { id: true, name: true, email: true } },
          listing: { select: { title: true, type: true } },
          provider: { select: { id: true, name: true } },
          destination: { select: { slug: true, name: true } },
          spot: { select: { name: true } },
          lines: { include: { slot: true } },
          payments: { orderBy: { createdAt: 'asc' } },
        },
      });
      for (const b of bookings) {
        if (providerScope !== null && !providersFor(b.listing.type)!.includes(b.providerId))
          continue;
        const line = b.lines[0];
        const startDate = line?.slot?.startsAt ?? b.createdAt;
        const rowDateKey = toDhakaDateKey(startDate);
        if (dateKey && rowDateKey !== dateKey) continue;
        const payment = b.payments.find((p) => p.type === 'CHARGE') ?? b.payments[0];
        results.push({
          id: b.id,
          publicRef: b.publicRef,
          engine: 'OFFERING',
          status: b.status,
          destinationSlug: b.destination.slug,
          destinationName: b.destination.name,
          spotName: b.spot?.name ?? null,
          providerId: b.provider.id,
          providerName: b.provider.name,
          title: b.listing.title,
          subtitle: b.lines.map((l) => `${l.quantity}× ${l.nameSnapshot}`).join(', '),
          tourist: b.tourist,
          dateKey: rowDateKey,
          startsAt: line?.slot?.startsAt.toISOString() ?? b.createdAt.toISOString(),
          endsAt: line?.slot?.endsAt.toISOString() ?? null,
          totalMinor: b.totalMinor,
          currency: b.currency.trim(),
          paymentProvider: payment?.provider ?? 'SANDBOX',
          paymentMethod: (payment?.method as PaymentMethod | null) ?? null,
          canCheckIn: b.status === 'CONFIRMED',
          canCancel:
            mode !== 'desk' && (b.status === 'CONFIRMED' || b.status === 'PENDING_PAYMENT'),
          canMarkNoShow: mode !== 'desk' && b.status === 'CONFIRMED',
          isDisputed: false,
          disputeReason: null,
          createdAt: b.createdAt.toISOString(),
        });
      }
    }

    // 5. PHOTO_JOB bookings
    if (wantEngine('PHOTO_JOB')) {
      const jobs = await this.prisma.photoJob.findMany({
        where: {
          ...(dateKey ? { shootDate: dateKey } : {}),
          ...(deskScope !== null ? { provider: { destinationId: { in: deskScope } } } : {}),
          ...(providerScope !== null ? { providerId: { in: providersFor('PHOTOGRAPHER')! } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          tourist: { select: { id: true, name: true, email: true } },
          provider: {
            include: { destination: { select: { slug: true, name: true } } },
          },
          photographer: { include: { spot: { select: { name: true } } } },
          package: { select: { name: true } },
          payments: { orderBy: { createdAt: 'asc' } },
        },
      });
      for (const j of jobs) {
        const payment = j.payments.find((p) => p.type === 'CHARGE') ?? j.payments[0];
        results.push({
          id: j.id,
          publicRef: j.publicRef,
          engine: 'PHOTO_JOB',
          status: j.status,
          destinationSlug: j.provider.destination.slug,
          destinationName: j.provider.destination.name,
          spotName: j.photographer.spot?.name ?? null,
          providerId: j.providerId,
          providerName: j.provider.name,
          title: `Photography · ${j.provider.name}`,
          subtitle: `${j.package?.name ?? 'Custom bid'} · ${j.shootDate} ${j.timeSlot}`,
          tourist: j.tourist,
          dateKey: j.shootDate,
          startsAt: null,
          endsAt: null,
          totalMinor: j.finalTotalMinor ?? j.estimatedTotalMinor,
          currency: j.currency.trim(),
          paymentProvider: payment?.provider ?? 'SANDBOX',
          paymentMethod: (payment?.method as PaymentMethod | null) ?? null,
          canCheckIn: j.status === 'SCHEDULED',
          canCancel:
            mode !== 'desk' &&
            ['SCHEDULED', 'AWAITING_APPROVAL', 'PENDING_PAYMENT'].includes(j.status),
          canMarkNoShow: false,
          isDisputed: j.status === 'DISPUTED',
          disputeReason: j.disputeReason,
          createdAt: j.createdAt.toISOString(),
        });
      }
    }

    // 6. RIDE_JOB bookings
    if (wantEngine('RIDE_JOB')) {
      const rides = await this.prisma.rideJob.findMany({
        where: {
          ...(deskScope !== null
            ? {
                OR: [
                  { request: { destinationId: { in: deskScope } } },
                  { requestId: null, provider: { destinationId: { in: deskScope } } },
                ],
              }
            : {}),
          ...(dateKey ? { rideDate: dateKey } : {}),
          ...(providerScope !== null ? { providerId: { in: providersFor('RIDE')! } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          request: { select: { destination: { select: { slug: true, name: true } } } },
          tourist: { select: { id: true, name: true, email: true } },
          provider: {
            include: { destination: { select: { slug: true, name: true } } },
          },
          payments: { orderBy: { createdAt: 'asc' } },
        },
      });
      for (const r of rides) {
        const payment = r.payments.find((p) => p.type === 'CHARGE') ?? r.payments[0];
        results.push({
          id: r.id,
          publicRef: r.publicRef,
          engine: 'RIDE_JOB',
          status: r.status,
          destinationSlug: r.request?.destination.slug ?? r.provider.destination.slug,
          destinationName: r.request?.destination.name ?? r.provider.destination.name,
          spotName: r.pickupPoint,
          providerId: r.providerId,
          providerName: r.provider.name,
          title: `${r.vehicleType} · ${r.pickupPoint} → ${r.dropoffPoint}`,
          subtitle: `${r.rideDate} ${r.timeWindow} · ${r.vehicleLabel}`,
          tourist: r.tourist,
          dateKey: r.rideDate,
          startsAt: null,
          endsAt: null,
          totalMinor: r.finalTotalMinor ?? r.estimatedTotalMinor,
          currency: r.currency.trim(),
          paymentProvider: payment?.provider ?? 'SANDBOX',
          paymentMethod: (payment?.method as PaymentMethod | null) ?? null,
          canCheckIn: r.status === 'CONFIRMED',
          canCancel: mode !== 'desk' && ['CONFIRMED', 'PENDING_DEPOSIT'].includes(r.status),
          canMarkNoShow: false,
          isDisputed: r.status === 'DISPUTED',
          disputeReason: null,
          createdAt: r.createdAt.toISOString(),
        });
      }
    }

    return results
      .filter((item) => {
        if (query.destination && item.destinationSlug !== query.destination) return false;
        if (query.status && item.status.toUpperCase() !== query.status.toUpperCase()) return false;
        if (qLower) {
          const hay =
            `${item.publicRef} ${item.title} ${item.subtitle} ${item.tourist.name} ${item.providerName}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async checkInBooking(
    actor: Actor,
    mode: 'admin' | 'provider' | 'desk',
    engine: PortalBookingEngine,
    ref: string,
    requestId?: string,
  ): Promise<{ publicRef: string; engine: PortalBookingEngine; status: string }> {
    const publicRef = ref.trim().toUpperCase();
    await this.assertBookingScope(actor, mode, engine, publicRef);

    if (engine === 'SUNBED' || engine === 'STAY') {
      const updated = await this.orders.adminCheckIn(actor, publicRef, {}, requestId);
      return { publicRef: updated.publicRef, engine, status: 'CHECKED_IN' };
    }
    if (engine === 'TABLE') {
      const updated = await this.reservations.adminCheckIn(actor, publicRef, requestId);
      return { publicRef: updated.publicRef, engine, status: updated.status };
    }
    if (engine === 'OFFERING') {
      const booking = await this.prisma.offeringBooking.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      });
      if (!booking) throw notFound('Booking not found.');
      if (booking.status !== 'CONFIRMED') {
        throw conflict(`Cannot check in booking in ${booking.status} status.`);
      }
      await this.prisma.$transaction(async (tx) => {
        await tx.offeringBooking.update({
          where: { id: booking.id },
          data: { status: 'CHECKED_IN', checkedInAt: new Date() },
        });
        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.OFFERING_BOOKING_CHECKED_IN,
            entityType: 'OfferingBooking',
            entityId: booking.id,
            details: { publicRef: booking.publicRef, mode },
            requestId,
          },
          tx,
        );
      });
      return { publicRef: booking.publicRef, engine, status: 'CHECKED_IN' };
    }
    if (engine === 'PHOTO_JOB') {
      const job = await this.prisma.photoJob.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      });
      if (!job) throw notFound('Photo job not found.');
      if (job.status !== 'SCHEDULED') {
        throw conflict(`Cannot start photo job in ${job.status} status.`);
      }
      await this.prisma.$transaction(async (tx) => {
        await tx.photoJob.update({ where: { id: job.id }, data: { status: 'IN_PROGRESS' } });
        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.PHOTO_JOB_STARTED,
            entityType: 'PhotoJob',
            entityId: job.id,
            details: { publicRef: job.publicRef, mode },
            requestId,
          },
          tx,
        );
      });
      return { publicRef: job.publicRef, engine, status: 'IN_PROGRESS' };
    }
    if (engine === 'RIDE_JOB') {
      const job = await this.prisma.rideJob.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      });
      if (!job) throw notFound('Ride job not found.');
      if (job.status !== 'CONFIRMED') {
        throw conflict(`Cannot start ride job in ${job.status} status.`);
      }
      await this.prisma.$transaction(async (tx) => {
        const moved = await tx.rideJob.updateMany({
          where: { id: job.id, status: 'CONFIRMED' },
          data: { status: 'IN_PROGRESS', startedAt: new Date() },
        });
        if (moved.count !== 1) throw conflict('This ride has already moved from confirmed.');
        await this.audit.record(
          {
            actorUserId: actor.id,
            action: 'ride.job.started',
            entityType: 'ride_job',
            entityId: job.id,
            details: { publicRef, mode },
            requestId,
          },
          tx,
        );
      });
      return { publicRef: job.publicRef, engine, status: 'IN_PROGRESS' };
    }
    throw unprocessable(`Check-in is not supported for ${engine}.`);
  }

  async cancelBooking(
    actor: Actor,
    mode: 'admin' | 'provider',
    engine: PortalBookingEngine,
    ref: string,
    reason?: string,
    requestId?: string,
  ): Promise<{ publicRef: string; engine: PortalBookingEngine; status: string }> {
    const publicRef = ref.trim().toUpperCase();
    await this.assertBookingScope(actor, mode, engine, publicRef);
    const cleanReason =
      reason?.trim() || (mode === 'admin' ? 'Cancelled by operator' : 'Cancelled by provider');

    if (engine === 'SUNBED' || engine === 'STAY') {
      const updated = await this.orders.cancelOrder(
        actor,
        publicRef,
        { reason: cleanReason },
        requestId,
        { allowStaffOverride: true },
      );
      return { publicRef: updated.publicRef, engine, status: updated.status };
    }
    if (engine === 'TABLE') {
      const updated = await this.reservations.adminCancel(
        actor,
        publicRef,
        { reason: cleanReason },
        requestId,
      );
      return { publicRef: updated.publicRef, engine, status: updated.status };
    }
    if (engine === 'FOOD') {
      const updated = await this.foodOrders.changeStatus(
        actor,
        publicRef,
        { status: 'CANCELLED', reason: cleanReason },
        requestId,
      );
      return { publicRef: updated.publicRef, engine, status: updated.status };
    }
    if (engine === 'OFFERING') {
      await this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM bookings WHERE UPPER(public_ref) = ${publicRef} FOR UPDATE`;
        if (locked.length === 0) throw notFound('Booking not found.');

        const booking = await tx.offeringBooking.findUnique({
          where: { id: locked[0].id },
          include: { lines: true },
        });
        if (!booking) throw notFound('Booking not found.');
        if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING_PAYMENT') {
          throw conflict(`Cannot cancel booking in ${booking.status} status.`);
        }
        const moved = await tx.offeringBooking.updateMany({
          where: { id: booking.id, status: booking.status },
          data: {
            status: 'CANCELLED',
            cancelledAt: new Date(),
            cancelReason: cleanReason,
            holdExpiresAt: null,
          },
        });
        if (moved.count !== 1) {
          throw conflict('Booking status changed.');
        }
        for (const line of booking.lines) {
          if (line.slotId) {
            await tx.offeringSlot.update({
              where: { id: line.slotId },
              data: { booked: { decrement: line.quantity } },
            });
          }
        }
        if (booking.status === 'PENDING_PAYMENT') {
          await tx.payment.updateMany({
            where: { bookingId: booking.id, type: 'CHARGE', status: 'PENDING' },
            data: { status: 'FAILED' },
          });
        }
        if (booking.status === 'CONFIRMED' && booking.totalMinor > 0) {
          await this.payments.refund(tx, {
            target: { bookingId: booking.id },
            amountMinor: booking.totalMinor,
            currency: booking.currency.trim(),
            reference: `${booking.publicRef}-REFUND-${Date.now()}`,
          });
        }
        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.OFFERING_BOOKING_CANCELLED,
            entityType: 'OfferingBooking',
            entityId: booking.id,
            details: { publicRef: booking.publicRef, reason: cleanReason, mode },
            requestId,
          },
          tx,
        );
      });
      return { publicRef, engine, status: 'CANCELLED' };
    }
    if (engine === 'PHOTO_JOB') {
      const job = await this.prisma.photoJob.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      });
      if (!job) throw notFound('Photo job not found.');
      if (!['PENDING_PAYMENT', 'AWAITING_APPROVAL', 'SCHEDULED'].includes(job.status)) {
        throw conflict(`Cannot cancel photo job in ${job.status} status.`);
      }
      await this.prisma.$transaction(async (tx) => {
        await tx.photoJob.update({
          where: { id: job.id },
          data: { status: 'CANCELLED', disputeResolution: cleanReason },
        });
        if (job.status === 'SCHEDULED' && job.depositMinor > 0) {
          await this.payments.refund(tx, {
            target: { photoJobId: job.id },
            amountMinor: job.depositMinor,
            currency: job.currency.trim(),
            reference: `${job.publicRef}-REFUND-${Date.now()}`,
          });
        }
        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.PHOTO_JOB_CANCELLED,
            entityType: 'PhotoJob',
            entityId: job.id,
            details: { publicRef: job.publicRef, reason: cleanReason, mode },
            requestId,
          },
          tx,
        );
      });
      return { publicRef: job.publicRef, engine, status: 'CANCELLED' };
    }
    if (engine === 'RIDE_JOB') {
      const job = await this.prisma.rideJob.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      });
      if (!job) throw notFound('Ride job not found.');
      if (!['PENDING_DEPOSIT', 'CONFIRMED'].includes(job.status)) {
        throw conflict(`Cannot cancel ride job in ${job.status} status.`);
      }
      await this.prisma.$transaction(async (tx) => {
        await tx.rideJob.update({
          where: { id: job.id },
          data: { status: 'CANCELLED' },
        });
        if (job.status === 'CONFIRMED' && job.depositMinor > 0) {
          await this.payments.refund(tx, {
            target: { rideJobId: job.id },
            amountMinor: job.depositMinor,
            currency: job.currency.trim(),
            reference: `${job.publicRef}-REFUND-${Date.now()}`,
          });
        }
      });
      return { publicRef: job.publicRef, engine, status: 'CANCELLED' };
    }

    throw unprocessable(`Cancel is not supported for ${engine}.`);
  }

  async markNoShow(
    actor: Actor,
    mode: 'admin' | 'provider',
    engine: PortalBookingEngine,
    ref: string,
    requestId?: string,
  ): Promise<{ publicRef: string; engine: PortalBookingEngine; status: string }> {
    if (engine !== 'OFFERING') {
      throw unprocessable('No-show marking is currently supported for offering bookings.');
    }
    const publicRef = ref.trim().toUpperCase();
    await this.assertBookingScope(actor, mode, engine, publicRef);

    const booking = await this.prisma.offeringBooking.findFirst({
      where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
    });
    if (!booking) throw notFound('Booking not found.');
    if (booking.status !== 'CONFIRMED') {
      throw conflict(`Cannot mark booking in ${booking.status} status as no-show.`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.offeringBooking.update({
        where: { id: booking.id },
        data: { status: 'NO_SHOW' },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.OFFERING_BOOKING_NO_SHOW,
          entityType: 'OfferingBooking',
          entityId: booking.id,
          details: { publicRef: booking.publicRef, mode },
          requestId,
        },
        tx,
      );
    });

    return { publicRef: booking.publicRef, engine, status: 'NO_SHOW' };
  }

  /** Lookup helper for ACT, PJ and PH references across Desk and Provider scanners. */
  async lookupExtendedTicket(
    actor: Actor,
    mode: 'desk' | 'provider',
    ref: string,
  ): Promise<DeskLookupDto> {
    const upper = ref.trim().toUpperCase();
    if (/^RIDE-/i.test(upper)) {
      await this.assertBookingScope(actor, mode, 'RIDE_JOB', upper);
      const r = await this.prisma.rideJob.findFirst({
        where: { publicRef: { equals: upper, mode: 'insensitive' } },
        include: {
          request: { select: { destination: { select: { slug: true, name: true } } } },
          tourist: { select: { id: true, name: true, email: true } },
          provider: {
            include: { destination: { select: { slug: true, name: true } } },
          },
          payments: { orderBy: { createdAt: 'asc' } },
        },
      });
      if (!r) throw notFound('Ride job not found.');
      const payment = r.payments.find((p) => p.type === 'CHARGE') ?? r.payments[0];
      return {
        kind: 'ride_job',
        booking: {
          id: r.id,
          publicRef: r.publicRef,
          engine: 'RIDE_JOB',
          status: r.status,
          destinationSlug: r.request?.destination.slug ?? r.provider.destination.slug,
          destinationName: r.request?.destination.name ?? r.provider.destination.name,
          spotName: r.pickupPoint,
          providerId: r.providerId,
          providerName: r.provider.name,
          title: `${r.vehicleType} · ${r.pickupPoint} → ${r.dropoffPoint}`,
          subtitle: `${r.rideDate} ${r.timeWindow} · ${r.vehicleLabel}`,
          tourist: r.tourist,
          dateKey: r.rideDate,
          startsAt: null,
          endsAt: null,
          totalMinor: r.finalTotalMinor ?? r.estimatedTotalMinor,
          currency: r.currency.trim(),
          paymentProvider: payment?.provider ?? 'SANDBOX',
          paymentMethod: (payment?.method as PaymentMethod | null) ?? null,
          canCheckIn: r.status === 'CONFIRMED',
          canCancel: mode !== 'desk' && ['CONFIRMED', 'PENDING_DEPOSIT'].includes(r.status),
          canMarkNoShow: false,
          isDisputed: r.status === 'DISPUTED',
          disputeReason: null,
          createdAt: r.createdAt.toISOString(),
        },
      };
    }
    if (/^ACT-/i.test(upper)) {
      await this.assertBookingScope(actor, mode, 'OFFERING', upper);
      const row = await this.prisma.offeringBooking.findFirst({
        where: { publicRef: { equals: upper, mode: 'insensitive' } },
        include: {
          tourist: { select: { id: true, name: true, email: true } },
          listing: { select: { slug: true, title: true, type: true } },
          destination: { select: { slug: true, name: true } },
          spot: { select: { name: true } },
          provider: { select: { name: true } },
          lines: { include: { slot: true } },
          payments: { orderBy: { createdAt: 'asc' } },
        },
      });
      if (!row) throw notFound(`Booking ${upper} was not found.`);
      const policy = (row.cancellationPolicy ?? {}) as Partial<CancellationPolicyDto>;
      return {
        kind: 'offering',
        booking: {
          id: row.id,
          publicRef: row.publicRef,
          status: row.status,
          listingId: row.listingId,
          listingSlug: row.listing.slug,
          listingTitle: row.listing.title,
          listingType: row.listing.type,
          destinationSlug: row.destination.slug,
          destinationName: row.destination.name,
          spotName: row.spot?.name ?? null,
          providerName: row.provider.name,
          totalMinor: row.totalMinor,
          currency: row.currency.trim(),
          holdExpiresAt: row.holdExpiresAt?.toISOString() ?? null,
          checkedInAt: row.checkedInAt?.toISOString() ?? null,
          cancelledAt: row.cancelledAt?.toISOString() ?? null,
          cancelReason: row.cancelReason,
          createdAt: row.createdAt.toISOString(),
          cancellationPolicy: {
            freeUntilHours: policy.freeUntilHours ?? 6,
            lateRefundPercent: policy.lateRefundPercent ?? 50,
            noShowRefundPercent: policy.noShowRefundPercent ?? 0,
          },
          payments: row.payments.map(serializePayment),
          lines: row.lines.map((l) => ({
            id: l.id,
            offeringId: l.offeringId,
            slotId: l.slotId,
            quantity: l.quantity,
            unitPriceMinor: l.unitPriceMinor,
            lineTotalMinor: l.lineTotalMinor,
            nameSnapshot: l.nameSnapshot,
            startsAt: l.slot?.startsAt.toISOString() ?? null,
            endsAt: l.slot?.endsAt.toISOString() ?? null,
          })),
          ticket: this.tickets.ticketFor(row.publicRef, row.status),
          tourist: row.tourist,
        },
      };
    }

    if (/^(PJOB|PJ|PH)-/i.test(upper)) {
      await this.assertBookingScope(actor, mode, 'PHOTO_JOB', upper);
      const job = await this.prisma.photoJob.findFirst({
        where: { publicRef: { equals: upper, mode: 'insensitive' } },
        include: {
          tourist: { select: { name: true } },
          provider: { include: { destination: { select: { name: true } } } },
          photographer: { include: { spot: { select: { name: true } } } },
          package: { select: { name: true } },
          request: { select: { publicRef: true } },
          previews: { orderBy: { sortOrder: 'asc' } },
          messages: { include: { sender: { select: { id: true, name: true, role: true } } } },
          payments: true,
        },
      });
      if (!job) throw notFound(`Photo job ${upper} was not found.`);
      return {
        kind: 'photo_job',
        job: {
          id: job.id,
          publicRef: job.publicRef,
          status: job.status,
          photographerPublicId: job.photographer.publicId,
          photographerName: job.provider.name,
          photographerCoverImage: job.photographer.coverImage,
          touristName: job.tourist.name,
          destinationName: job.provider.destination.name,
          spotName: job.photographer.spot?.name ?? null,
          packageName: job.package?.name ?? null,
          requestRef: job.request?.publicRef ?? null,
          shootDate: job.shootDate,
          timeSlot: job.timeSlot,
          priceUnit: job.priceUnit,
          unitPriceMinor: job.unitPriceMinor,
          includedCount: job.includedCount,
          extraUnitPriceMinor: job.extraUnitPriceMinor,
          depositMinor: job.depositMinor,
          estimatedTotalMinor: job.estimatedTotalMinor,
          deliveredCount: job.deliveredCount,
          selectedCount: job.selectedCount,
          finalTotalMinor: job.finalTotalMinor,
          deliveryLink: mode === 'desk' ? null : job.deliveryLink,
          deliveredAt: job.deliveredAt?.toISOString() ?? null,
          settledAt: job.settledAt?.toISOString() ?? null,
          disputeReason: job.disputeReason,
          disputeResolution: job.disputeResolution,
          rating: job.rating,
          reviewComment: job.reviewComment,
          reviewedAt: job.reviewedAt?.toISOString() ?? null,
          currency: job.currency.trim(),
          previews: (mode === 'desk' ? [] : job.previews).map((p) => ({
            id: p.id,
            imageUrl: p.imageUrl,
            caption: p.caption,
            sortOrder: p.sortOrder,
            selected: p.selected,
          })),
          messages: (mode === 'desk' ? [] : job.messages).map((m) => ({
            id: m.id,
            senderUserId: m.senderUserId,
            senderName: m.sender.name,
            senderRole: m.sender.role,
            body: m.body,
            createdAt: m.createdAt.toISOString(),
          })),
          payments: job.payments.map((p) => ({
            id: p.id,
            type: p.type,
            purpose: p.purpose,
            provider: p.provider,
            method: (p.method as PaymentMethod | null) ?? null,
            status: p.status,
            amountMinor: p.amountMinor,
            currency: p.currency.trim(),
            externalRef: p.externalRef,
            createdAt: p.createdAt.toISOString(),
          })),
          createdAt: job.createdAt.toISOString(),
        },
      };
    }

    throw unprocessable('Unrecognized booking reference.');
  }

  /** Enforces provider or desk scope before mutating/reading a booking; 404 when out of scope. */
  async assertBookingScope(
    actor: Actor,
    mode: 'admin' | 'provider' | 'desk',
    engine: PortalBookingEngine,
    publicRef: string,
  ): Promise<void> {
    if (mode === 'admin' || actor.role === 'ADMIN') return;

    if (mode === 'desk') {
      const deskScope = await this.scope.deskScope(actor);
      let destId: string | null = null;
      if (engine === 'SUNBED' || engine === 'STAY') {
        destId = await this.scope.orderDestinationId(publicRef);
      } else if (engine === 'TABLE') {
        destId = await this.scope.reservationDestinationId(publicRef);
      } else if (engine === 'OFFERING') {
        destId = await this.scope.offeringBookingDestinationId(publicRef);
      } else if (engine === 'PHOTO_JOB') {
        destId = await this.scope.photoJobDestinationId(publicRef);
      } else if (engine === 'RIDE_JOB') {
        destId = await this.scope.rideJobDestinationId(publicRef);
      }
      if (!this.scope.inScope(deskScope, destId)) {
        throw notFound(`Booking ${publicRef} was not found.`);
      }
      return;
    }

    // Provider scope
    const providerIds = await this.scope.providerScope(actor, {
      serviceType:
        engine === 'SUNBED'
          ? 'SUNBED'
          : engine === 'STAY'
            ? 'STAY'
            : engine === 'TABLE' || engine === 'FOOD'
              ? 'DINING'
              : engine === 'PHOTO_JOB'
                ? 'PHOTOGRAPHER'
                : engine === 'RIDE_JOB'
                  ? 'RIDE'
                  : undefined,
    });
    if (!providerIds || providerIds.length === 0) {
      throw notFound(`Booking ${publicRef} was not found.`);
    }

    if (engine === 'SUNBED' || engine === 'STAY') {
      const [sunbedProviderIds, stayProviderIds] = await Promise.all([
        this.scope.providerScope(actor, { serviceType: 'SUNBED' }),
        this.scope.providerScope(actor, { serviceType: 'STAY' }),
      ]);
      const order = await this.prisma.order.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
        select: {
          items: {
            select: { sunbed: { select: { beachPoint: { select: { providerId: true } } } } },
          },
          hotelBookings: { select: { hotel: { select: { providerId: true } } } },
        },
      });
      if (!order || (order.items.length === 0 && order.hotelBookings.length === 0)) {
        throw notFound(`Booking ${publicRef} was not found.`);
      }
      const sunbedOk = order.items.every((i) => {
        const id = i.sunbed.beachPoint.providerId;
        return id !== null && (sunbedProviderIds === null || sunbedProviderIds.includes(id));
      });
      const stayOk = order.hotelBookings.every((b) => {
        const id = b.hotel.providerId;
        return id !== null && (stayProviderIds === null || stayProviderIds.includes(id));
      });
      if (!sunbedOk || !stayOk) {
        throw notFound(`Booking ${publicRef} was not found.`);
      }
      return;
    }

    if (engine === 'TABLE') {
      await this.scope.assertVenue(actor, await this.scope.reservationVenueId(publicRef));
      return;
    }

    if (engine === 'FOOD') {
      await this.scope.assertVenue(actor, await this.scope.foodOrderVenueId(publicRef));
      return;
    }

    if (engine === 'OFFERING') {
      const b = await this.prisma.offeringBooking.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
        select: { providerId: true, listing: { select: { type: true } } },
      });
      if (!b || !providerIds.includes(b.providerId)) {
        throw notFound(`Booking ${publicRef} was not found.`);
      }
      await this.scope.assertProvider(actor, b.providerId, { serviceType: b.listing.type });
      return;
    }

    if (engine === 'PHOTO_JOB') {
      const j = await this.prisma.photoJob.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
        select: { providerId: true },
      });
      if (!j || !providerIds.includes(j.providerId)) {
        throw notFound(`Photo job ${publicRef} was not found.`);
      }
      return;
    }

    if (engine === 'RIDE_JOB') {
      const j = await this.prisma.rideJob.findFirst({
        where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
        select: { providerId: true },
      });
      if (!j || !providerIds.includes(j.providerId)) {
        throw notFound(`Ride job ${publicRef} was not found.`);
      }
    }
  }
}

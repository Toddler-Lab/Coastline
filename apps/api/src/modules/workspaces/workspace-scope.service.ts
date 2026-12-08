import { Injectable } from '@nestjs/common';
import type {
  ListingType,
  ProviderMembershipDto,
  ProviderMemberRole,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { forbidden, notFound } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';

/** `null` means unrestricted (ADMIN). */
export type Scope = string[] | null;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Workspace scope (WP-04 / WP-16 / WP-17 / WP-23).
 *
 * Provider members act only on assets of the providers they belong to; desk
 * staff act only inside their assigned destinations. Scope always comes from
 * `provider_members` and `desk_assignments`, never from request input.
 * Records outside scope answer 404; `STAFF` attempting `OWNER`-only writes
 * answers 403.
 */
@Injectable()
export class WorkspaceScopeService {
  constructor(private readonly prisma: PrismaService) {}

  /** Approved provider memberships (plus service types) reported in `/session`. */
  async memberships(userId: string): Promise<ProviderMembershipDto[]> {
    const rows = await this.prisma.providerMember.findMany({
      where: { userId },
      include: {
        provider: {
          select: {
            id: true,
            name: true,
            status: true,
            serviceTypes: {
              where: { status: 'APPROVED' },
              select: { listingType: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => ({
      providerId: row.provider.id,
      name: row.provider.name,
      role: row.role,
      status: row.provider.status,
      serviceTypes: row.provider.serviceTypes.map((st) => st.listingType),
    }));
  }

  async deskDestinationSlugs(userId: string): Promise<string[]> {
    const rows = await this.prisma.deskAssignment.findMany({
      where: { userId, destination: { isActive: true } },
      select: { destination: { select: { slug: true } } },
    });
    return rows.map((row) => row.destination.slug);
  }

  /** Approved provider IDs the actor may operate on (`null` for ADMIN). */
  async providerScope(
    actor: Actor,
    options: { includeUnapproved?: boolean; serviceType?: ListingType } = {},
  ): Promise<Scope> {
    if (actor.role === 'ADMIN') return null;
    if (actor.role !== 'PROVIDER') return [];
    const rows = await this.prisma.providerMember.findMany({
      where: {
        userId: actor.id,
        provider: {
          ...(options.includeUnapproved ? {} : { status: 'APPROVED' }),
          ...(options.serviceType
            ? { serviceTypes: { some: { listingType: options.serviceType, status: 'APPROVED' } } }
            : {}),
        },
      },
      select: { providerId: true },
    });
    return rows.map((row) => row.providerId);
  }

  /**
   * Approved service verticals (`ListingType`) held by the actor across their
   * `APPROVED` providers (`null` for `ADMIN`). Asset ownership never grants
   * a vertical capability: only explicit approved service-type rows do.
   */
  async approvedServiceTypes(actor: Actor): Promise<ListingType[] | null> {
    if (actor.role === 'ADMIN') return null;
    if (actor.role !== 'PROVIDER') return [];
    const rows = await this.prisma.providerServiceType.findMany({
      where: {
        status: 'APPROVED',
        provider: { status: 'APPROVED', members: { some: { userId: actor.id } } },
      },
      select: { listingType: true },
    });
    return [...new Set(rows.map((row) => row.listingType))];
  }

  /**
   * Ensures a `PROVIDER` actor holds at least one of the required `APPROVED`
   * service types (e.g. `DINING`, `RIDE`, `STAY`, `SUNBED`, `PHOTOGRAPHER`).
   * `ADMIN` bypasses. Throws `403 Forbidden` otherwise.
   */
  async assertServiceType(
    actor: Actor,
    required: ListingType | ListingType[],
    message?: string,
  ): Promise<void> {
    if (actor.role === 'ADMIN') return;
    const wanted = Array.isArray(required) ? required : [required];
    const owned = await this.approvedServiceTypes(actor);
    if (!owned || !wanted.some((t) => owned.includes(t))) {
      throw forbidden(
        message ?? `Your provider account is not approved for ${wanted.join(' / ')} operations.`,
      );
    }
  }

  /** Role of actor within a specific provider, or `'ADMIN'`. Throws 404 if out of scope. */
  async providerRole(
    actor: Actor,
    providerId: string,
    options: { includeUnapproved?: boolean; serviceType?: ListingType } = {},
  ): Promise<ProviderMemberRole | 'ADMIN'> {
    if (actor.role === 'ADMIN') return 'ADMIN';
    if (actor.role !== 'PROVIDER' || !UUID_RE.test(providerId)) {
      throw notFound('Not found.');
    }
    const row = await this.prisma.providerMember.findUnique({
      where: { providerId_userId: { providerId, userId: actor.id } },
      include: {
        provider: {
          select: {
            status: true,
            serviceTypes: { where: { status: 'APPROVED' }, select: { listingType: true } },
          },
        },
      },
    });
    if (
      !row ||
      (!options.includeUnapproved && row.provider.status !== 'APPROVED') ||
      (options.serviceType &&
        !row.provider.serviceTypes.some((st) => st.listingType === options.serviceType))
    ) {
      throw notFound('Not found.');
    }
    return row.role;
  }

  async assertProvider(
    actor: Actor,
    providerId: string,
    options: { ownerOnly?: string; includeUnapproved?: boolean; serviceType?: ListingType } = {},
  ): Promise<ProviderMemberRole | 'ADMIN'> {
    const role = await this.providerRole(actor, providerId, {
      includeUnapproved: options.includeUnapproved,
      serviceType: options.serviceType,
    });
    if (options.ownerOnly && role === 'STAFF') {
      throw forbidden(options.ownerOnly);
    }
    return role;
  }

  /** Listing ownership check; returns owning providerId and actor role. */
  async assertListing(
    actor: Actor,
    listingIdOrSlug: string,
    options: { ownerOnly?: string } = {},
  ): Promise<{ listingId: string; providerId: string; role: ProviderMemberRole | 'ADMIN' }> {
    const listing = await this.prisma.listing.findFirst({
      where: UUID_RE.test(listingIdOrSlug)
        ? { id: listingIdOrSlug }
        : { OR: [{ slug: listingIdOrSlug }, { publicId: listingIdOrSlug }] },
      select: { id: true, providerId: true },
    });
    if (!listing) throw notFound('Listing not found.');
    const role = await this.assertProvider(actor, listing.providerId, {
      ownerOnly: options.ownerOnly,
      includeUnapproved: true,
    });
    return { listingId: listing.id, providerId: listing.providerId, role };
  }

  async assertOffering(
    actor: Actor,
    offeringId: string,
    options: { ownerOnly?: string } = {},
  ): Promise<{
    offeringId: string;
    listingId: string;
    providerId: string;
    role: ProviderMemberRole | 'ADMIN';
  }> {
    if (!UUID_RE.test(offeringId)) throw notFound('Offering not found.');
    const offering = await this.prisma.offering.findUnique({
      where: { id: offeringId },
      select: { id: true, listingId: true, listing: { select: { providerId: true, type: true } } },
    });
    if (!offering) throw notFound('Offering not found.');
    const role = await this.assertProvider(actor, offering.listing.providerId, {
      serviceType: offering.listing.type,
      ownerOnly: options.ownerOnly,
    });
    return {
      offeringId: offering.id,
      listingId: offering.listingId,
      providerId: offering.listing.providerId,
      role,
    };
  }

  async assertOfferingSlot(
    actor: Actor,
    slotId: string,
    options: { ownerOnly?: string } = {},
  ): Promise<{
    slotId: string;
    offeringId: string;
    providerId: string;
    role: ProviderMemberRole | 'ADMIN';
  }> {
    if (!UUID_RE.test(slotId)) throw notFound('Slot not found.');
    const slot = await this.prisma.offeringSlot.findUnique({
      where: { id: slotId },
      select: {
        id: true,
        offeringId: true,
        offering: { select: { listing: { select: { providerId: true, type: true } } } },
      },
    });
    if (!slot) throw notFound('Slot not found.');
    const providerId = slot.offering.listing.providerId;
    const role = await this.assertProvider(actor, providerId, {
      ownerOnly: options.ownerOnly,
      serviceType: slot.offering.listing.type,
    });
    return { slotId: slot.id, offeringId: slot.offeringId, providerId, role };
  }

  async assertHotelRoomType(
    actor: Actor,
    roomTypeId: string,
    options: { ownerOnly?: string } = {},
  ): Promise<{
    roomTypeId: string;
    hotelId: string;
    providerId: string | null;
    role: ProviderMemberRole | 'ADMIN';
  }> {
    if (!UUID_RE.test(roomTypeId)) throw notFound('Room type not found.');
    const rt = await this.prisma.roomType.findUnique({
      where: { id: roomTypeId },
      select: { id: true, hotelId: true, hotel: { select: { providerId: true } } },
    });
    if (!rt) throw notFound('Room type not found.');
    if (actor.role === 'ADMIN') {
      return {
        roomTypeId: rt.id,
        hotelId: rt.hotelId,
        providerId: rt.hotel.providerId,
        role: 'ADMIN',
      };
    }
    if (!rt.hotel.providerId) throw notFound('Room type not found.');
    const role = await this.assertProvider(actor, rt.hotel.providerId, {
      serviceType: 'STAY',
      ownerOnly: options.ownerOnly,
    });
    return { roomTypeId: rt.id, hotelId: rt.hotelId, providerId: rt.hotel.providerId, role };
  }

  async assertHotelRoom(
    actor: Actor,
    roomId: string,
    options: { ownerOnly?: string } = {},
  ): Promise<{ roomId: string; hotelId: string; role: ProviderMemberRole | 'ADMIN' }> {
    if (!UUID_RE.test(roomId)) throw notFound('Room not found.');
    const room = await this.prisma.hotelRoom.findUnique({
      where: { id: roomId },
      select: { id: true, hotelId: true, hotel: { select: { providerId: true } } },
    });
    if (!room) throw notFound('Room not found.');
    if (actor.role === 'ADMIN') {
      return { roomId: room.id, hotelId: room.hotelId, role: 'ADMIN' };
    }
    if (!room.hotel.providerId) throw notFound('Room not found.');
    const role = await this.assertProvider(actor, room.hotel.providerId, {
      serviceType: 'STAY',
      ownerOnly: options.ownerOnly,
    });
    return { roomId: room.id, hotelId: room.hotelId, role };
  }

  async assertBeachPoint(
    actor: Actor,
    code: string,
    options: { ownerOnly?: string } = {},
  ): Promise<{ beachPointId: string; code: string; role: ProviderMemberRole | 'ADMIN' }> {
    const bp = await this.prisma.beachPoint.findUnique({
      where: { code: code.toUpperCase() },
      select: { id: true, code: true, providerId: true },
    });
    if (!bp) throw notFound('Beach point not found.');
    if (actor.role === 'ADMIN') {
      return { beachPointId: bp.id, code: bp.code, role: 'ADMIN' };
    }
    if (!bp.providerId) throw notFound('Beach point not found.');
    const role = await this.assertProvider(actor, bp.providerId, {
      serviceType: 'SUNBED',
      ownerOnly: options.ownerOnly,
    });
    return { beachPointId: bp.id, code: bp.code, role };
  }

  async assertSunbed(
    actor: Actor,
    sunbedId: string,
    options: { ownerOnly?: string } = {},
  ): Promise<{ sunbedId: string; beachPointId: string; role: ProviderMemberRole | 'ADMIN' }> {
    if (!UUID_RE.test(sunbedId)) throw notFound('Sunbed not found.');
    const bed = await this.prisma.sunbed.findUnique({
      where: { id: sunbedId },
      select: { id: true, beachPointId: true, beachPoint: { select: { providerId: true } } },
    });
    if (!bed) throw notFound('Sunbed not found.');
    if (actor.role === 'ADMIN') {
      return { sunbedId: bed.id, beachPointId: bed.beachPointId, role: 'ADMIN' };
    }
    if (!bed.beachPoint.providerId) throw notFound('Sunbed not found.');
    const role = await this.assertProvider(actor, bed.beachPoint.providerId, {
      serviceType: 'SUNBED',
      ownerOnly: options.ownerOnly,
    });
    return { sunbedId: bed.id, beachPointId: bed.beachPointId, role };
  }

  async assertDiningTable(
    actor: Actor,
    tableId: string,
    options: { ownerOnly?: string } = {},
  ): Promise<{ tableId: string; venueId: string; role: ProviderMemberRole | 'ADMIN' }> {
    if (!UUID_RE.test(tableId)) throw notFound('Table not found.');
    const table = await this.prisma.diningTable.findUnique({
      where: { id: tableId },
      select: { id: true, venueId: true },
    });
    if (!table) throw notFound('Table not found.');
    const role = await this.venueRole(actor, table.venueId);
    if (options.ownerOnly && role === 'STAFF') {
      throw forbidden(options.ownerOnly);
    }
    return { tableId: table.id, venueId: table.venueId, role };
  }

  /** Venue ids the actor may manage. */
  async venueScope(actor: Actor): Promise<Scope> {
    if (actor.role === 'ADMIN') return null;
    if (actor.role !== 'PROVIDER') return [];
    const venues = await this.prisma.diningVenue.findMany({
      where: {
        provider: {
          status: 'APPROVED',
          serviceTypes: { some: { listingType: 'DINING', status: 'APPROVED' } },
          members: { some: { userId: actor.id } },
        },
      },
      select: { id: true },
    });
    return venues.map((venue) => venue.id);
  }

  /** The actor's member role at the provider that runs this venue, or ADMIN. */
  async venueRole(actor: Actor, venueId: string): Promise<ProviderMemberRole | 'ADMIN'> {
    if (actor.role === 'ADMIN') {
      return 'ADMIN';
    }
    const venue = await this.prisma.diningVenue.findUnique({
      where: { id: venueId },
      select: {
        provider: {
          select: {
            status: true,
            serviceTypes: {
              where: { listingType: 'DINING', status: 'APPROVED' },
              select: { id: true },
            },
            members: { where: { userId: actor.id }, select: { role: true } },
          },
        },
      },
    });
    const member =
      venue?.provider?.status === 'APPROVED' && venue.provider.serviceTypes.length > 0
        ? venue.provider.members[0]
        : undefined;
    if (actor.role !== 'PROVIDER' || !member) {
      throw notFound('Not found.');
    }
    return member.role;
  }

  /** Throws 404 unless the venue is in scope; 403 when an owner is required and the actor is staff. */
  async assertVenue(
    actor: Actor,
    venueId: string,
    options: { ownerOnly?: string } = {},
  ): Promise<void> {
    const role = await this.venueRole(actor, venueId);
    if (options.ownerOnly && role === 'STAFF') {
      throw forbidden(options.ownerOnly);
    }
  }

  async venueIdByCode(code: string): Promise<string> {
    const venue = await this.prisma.diningVenue.findUnique({
      where: { code: code.toUpperCase() },
      select: { id: true },
    });
    if (!venue) throw notFound('Dining venue not found.');
    return venue.id;
  }

  /** Destination ids the actor may work in at a desk. */
  async deskScope(actor: Actor): Promise<Scope> {
    if (actor.role === 'ADMIN') return null;
    if (actor.role !== 'DESK') return [];
    const rows = await this.prisma.deskAssignment.findMany({
      where: { userId: actor.id, destination: { isActive: true } },
      select: { destinationId: true },
    });
    return rows.map((row) => row.destinationId);
  }

  /** Destination of a sunbed or hotel booking, from its beach point or hotel. */
  async orderDestinationId(publicRef: string): Promise<string | null> {
    const order = await this.prisma.order.findFirst({
      where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      select: {
        items: {
          select: {
            sunbed: {
              select: { beachPoint: { select: { spot: { select: { destinationId: true } } } } },
            },
          },
        },
        hotelBookings: { select: { hotel: { select: { destinationId: true } } } },
      },
    });
    if (!order) return null;
    const destinations = [
      ...order.items.map((i) => i.sunbed.beachPoint.spot.destinationId),
      ...order.hotelBookings.map((b) => b.hotel.destinationId),
    ];
    return destinations.length && destinations.every((id) => id === destinations[0])
      ? destinations[0]
      : null;
  }

  async reservationDestinationId(publicRef: string): Promise<string | null> {
    const reservation = await this.prisma.tableReservation.findFirst({
      where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      select: { venue: { select: { destinationId: true } } },
    });
    return reservation?.venue.destinationId ?? null;
  }

  async offeringBookingDestinationId(publicRef: string): Promise<string | null> {
    const booking = await this.prisma.offeringBooking.findFirst({
      where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      select: { destinationId: true },
    });
    return booking?.destinationId ?? null;
  }

  async photoJobDestinationId(publicRef: string): Promise<string | null> {
    const job = await this.prisma.photoJob.findFirst({
      where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      select: { provider: { select: { destinationId: true } } },
    });
    return job?.provider.destinationId ?? null;
  }

  async rideJobDestinationId(publicRef: string): Promise<string | null> {
    const job = await this.prisma.rideJob.findFirst({
      where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      select: {
        request: { select: { destinationId: true } },
        provider: { select: { destinationId: true } },
      },
    });
    return job?.request?.destinationId ?? job?.provider.destinationId ?? null;
  }

  async venueCodes(scope: Scope): Promise<Set<string> | null> {
    if (scope === null) return null;
    const venues = await this.prisma.diningVenue.findMany({
      where: { id: { in: scope } },
      select: { code: true },
    });
    return new Set(venues.map((venue) => venue.code));
  }

  async reservationVenueId(publicRef: string): Promise<string> {
    const row = await this.prisma.tableReservation.findFirst({
      where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      select: { venueId: true },
    });
    if (!row) throw notFound(`Reservation ${publicRef} was not found.`);
    return row.venueId;
  }

  async foodOrderVenueId(publicRef: string): Promise<string> {
    const row = await this.prisma.foodOrder.findFirst({
      where: { publicRef: { equals: publicRef, mode: 'insensitive' } },
      select: { venueId: true },
    });
    if (!row) throw notFound(`Food order ${publicRef} was not found.`);
    return row.venueId;
  }

  async menuItemVenueId(id: string): Promise<string> {
    const row = UUID_RE.test(id)
      ? await this.prisma.menuItem.findUnique({ where: { id }, select: { venueId: true } })
      : null;
    if (!row) throw notFound('Menu item not found.');
    return row.venueId;
  }

  /** Keeps the orders whose beach point or hotel lies in the scope's destinations. */
  async filterOrders<
    T extends {
      items: Array<{ beachPointCode: string }>;
      hotelBookings?: Array<{ hotelId: string }>;
    },
  >(scope: Scope, orders: T[]): Promise<T[]> {
    if (scope === null) return orders;
    const [points, hotels] = await Promise.all([
      this.prisma.beachPoint.findMany({
        select: { code: true, spot: { select: { destinationId: true } } },
      }),
      this.prisma.hotel.findMany({ where: { destinationId: { in: scope } }, select: { id: true } }),
    ]);
    const pointCodes = new Set(
      points.filter((point) => scope.includes(point.spot.destinationId)).map((point) => point.code),
    );
    const hotelIds = new Set(hotels.map((hotel) => hotel.id));
    return orders.filter(
      (order) =>
        (order.items.length > 0 || (order.hotelBookings?.length ?? 0) > 0) &&
        order.items.every((item) => pointCodes.has(item.beachPointCode)) &&
        (order.hotelBookings ?? []).every((booking) => hotelIds.has(booking.hotelId)),
    );
  }

  inScope(scope: Scope, id: string | null): boolean {
    return scope === null || (id !== null && scope.includes(id));
  }
}

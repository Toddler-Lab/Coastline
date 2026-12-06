import { Injectable } from '@nestjs/common';
import {
  REVIEW_LIMITS,
  type AdminReviewDto,
  type ListingReviewsPageDto,
  type OwnReviewDto,
  type ProviderReviewDto,
  type PublicReviewDto,
  type ReviewEligibilityDto,
  type ReviewListingRefDto,
  type ReviewStatus,
} from '@coastline/api-contracts';
import { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound, unprocessable, validation } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../messaging/notifications.service';
import { WorkspaceScopeService } from '../workspaces/workspace-scope.service';
import type { CreateReviewDto, HideReviewDto, ReplyReviewDto } from './dto/reviews.dto';
import {
  firstName,
  foodOrderProgress,
  offeringProgress,
  orderProgress,
  ratingSummary,
  reservationProgress,
  reviewEligibility,
  type BookingProgress,
} from './reviews.rules';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAFF_PAGE = 200;

const LISTING_REF = { select: { publicId: true, slug: true, title: true, titleBn: true } } as const;

const REVIEW_INCLUDE = {
  listing: LISTING_REF,
  tourist: { select: { name: true } },
  provider: { select: { id: true, publicId: true, name: true } },
} satisfies Prisma.ReviewInclude;

type ReviewRow = Prisma.ReviewGetPayload<{ include: typeof REVIEW_INCLUDE }>;

/** A tourist's booking from any engine, reduced to what reviewing needs. */
interface ResolvedBooking {
  ref: string;
  progress: BookingProgress;
  /** `null` when the engine has no listing to review (rides, photo jobs, unlinked venues). */
  listingId: string | null;
}

/**
 * Reviews (WP-25, workflows.md section 9, api.md).
 *
 * Only the booking's tourist reviews it, once, within 14 days of completion.
 * Listing and provider always come from the database, never from the client.
 * Every write that changes what is published recalculates the listing rating
 * in the same transaction, after locking the listing row so concurrent writes
 * on one listing cannot leave a stale aggregate.
 */
@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: WorkspaceScopeService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------------- public

  async listingReviews(
    key: string,
    query: { cursor?: string; limit?: number },
  ): Promise<ListingReviewsPageDto> {
    const listing = await this.findPublicListing(key);
    if (!listing) throw notFound('Listing not found.');
    if (query.cursor !== undefined && !UUID_RE.test(query.cursor)) {
      throw validation('Invalid cursor.');
    }
    const take = query.limit ?? REVIEW_LIMITS.pageSize;
    const rows = await this.prisma.review.findMany({
      where: { listingId: listing.id, status: 'PUBLISHED' },
      include: REVIEW_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, take);
    return {
      listing: listingRef(listing),
      ratingAvg: listing.ratingAvg,
      ratingCount: listing.ratingCount,
      reviews: page.map(toPublic),
      nextCursor: rows.length > take ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  /**
   * Listings are addressed by slug, public id or id; the visitor site's
   * `hotel-<slug>` and `dining-<code>` ids also resolve through the engine's
   * linked listing.
   */
  private async findPublicListing(key: string) {
    const trimmed = key.trim();
    const where: Prisma.ListingWhereInput = {
      status: 'ACTIVE',
      provider: { status: 'APPROVED' },
      destination: { isActive: true },
    };
    const select = {
      id: true,
      publicId: true,
      slug: true,
      title: true,
      titleBn: true,
      ratingAvg: true,
      ratingCount: true,
    } as const;
    const direct = await this.prisma.listing.findFirst({
      where: {
        ...where,
        OR: [
          { slug: trimmed.toLowerCase() },
          { publicId: trimmed },
          ...(UUID_RE.test(trimmed) ? [{ id: trimmed }] : []),
        ],
      },
      select,
    });
    if (direct) return direct;
    if (trimmed.startsWith('hotel-')) {
      return this.prisma.listing.findFirst({
        where: { ...where, hotel: { slug: trimmed.slice(6) } },
        select,
      });
    }
    if (trimmed.startsWith('dining-')) {
      return this.prisma.listing.findFirst({
        where: { ...where, diningVenue: { code: trimmed.slice(7).toUpperCase() } },
        select,
      });
    }
    return null;
  }

  // --------------------------------------------------------------- tourist

  async eligibility(actor: Actor, ref: string): Promise<ReviewEligibilityDto> {
    const booking = await this.resolveBooking(actor.id, ref);
    if (!booking) throw notFound('Booking not found.');
    const [existing, listing] = await Promise.all([
      this.prisma.review.findUnique({
        where: { bookingRef: booking.ref },
        include: REVIEW_INCLUDE,
      }),
      booking.listingId
        ? this.prisma.listing.findUnique({ where: { id: booking.listingId }, ...LISTING_REF })
        : null,
    ]);
    const result = reviewEligibility(booking.progress, {
      hasListing: listing !== null,
      alreadyReviewed: existing !== null,
      now: new Date(),
    });
    return {
      bookingRef: booking.ref,
      eligible: result.eligible,
      reason: result.reason,
      reviewableUntil: result.reviewableUntil?.toISOString() ?? null,
      listing: listing ? listingRef(listing) : null,
      review: existing ? toOwn(existing) : null,
    };
  }

  async create(actor: Actor, dto: CreateReviewDto): Promise<OwnReviewDto> {
    const booking = await this.resolveBooking(actor.id, dto.bookingRef);
    // Someone else's booking answers exactly like a missing one.
    if (!booking) throw validation('Review one of your own bookings by its reference.');
    const listing = booking.listingId
      ? await this.prisma.listing.findUnique({
          where: { id: booking.listingId },
          select: { id: true, providerId: true, title: true },
        })
      : null;
    const existing = await this.prisma.review.findUnique({
      where: { bookingRef: booking.ref },
      select: { id: true },
    });
    const result = reviewEligibility(booking.progress, {
      hasListing: listing !== null,
      alreadyReviewed: existing !== null,
      now: new Date(),
    });
    if (!result.eligible) {
      const messages: Record<string, string> = {
        ALREADY_REVIEWED: 'This booking has already been reviewed.',
        NO_LISTING: 'This booking cannot be reviewed here.',
        NOT_REVIEWABLE: 'Cancelled, expired and no-show bookings cannot be reviewed.',
        NOT_COMPLETED: 'You can review a booking once it is completed.',
        WINDOW_CLOSED: `Reviews close ${REVIEW_LIMITS.windowDays} days after the booking completes.`,
      };
      const message = messages[result.reason ?? 'NOT_COMPLETED']!;
      if (result.reason === 'ALREADY_REVIEWED') throw conflict(message);
      throw unprocessable(message, { reason: result.reason });
    }

    let reviewId: string;
    try {
      reviewId = await this.prisma.$transaction(async (tx) => {
        await lockListing(tx, listing!.id);
        const review = await tx.review.create({
          data: {
            bookingRef: booking.ref,
            listingId: listing!.id,
            providerId: listing!.providerId,
            touristId: actor.id,
            rating: dto.rating,
            body: dto.body,
          },
          select: { id: true },
        });
        await recalculateListingRating(tx, listing!.id);
        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.REVIEW_CREATED,
            entityType: 'review',
            entityId: review.id,
            details: { bookingRef: booking.ref, listingId: listing!.id, rating: dto.rating },
          },
          tx,
        );
        await this.notifications.notifyProviderMembers(
          listing!.providerId,
          {
            kind: 'SYSTEM',
            title: 'New review',
            body: `${dto.rating}★ review on ${listing!.title}.`,
            link: '/provider/reviews',
          },
          undefined,
          tx,
        );
        return review.id;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw conflict('This booking has already been reviewed.');
      }
      throw error;
    }
    const row = await this.prisma.review.findUniqueOrThrow({
      where: { id: reviewId },
      include: REVIEW_INCLUDE,
    });
    return toOwn(row);
  }

  /**
   * Finds the caller's booking by reference in every engine that books a
   * listing. Another tourist's booking is indistinguishable from a missing one.
   */
  private async resolveBooking(touristId: string, rawRef: string): Promise<ResolvedBooking | null> {
    const ref = rawRef.trim();
    const where = { publicRef: { equals: ref, mode: 'insensitive' as const }, touristId };
    const [order, reservation, foodOrder, offering, photoJob, rideJob] = await Promise.all([
      this.prisma.order.findFirst({
        where,
        select: {
          publicRef: true,
          status: true,
          items: {
            select: {
              status: true,
              checkedInAt: true,
              sunbed: { select: { beachPoint: { select: { listingId: true } } } },
            },
          },
          hotelBookings: {
            select: { status: true, checkedInAt: true, hotel: { select: { listingId: true } } },
          },
        },
      }),
      this.prisma.tableReservation.findFirst({
        where,
        select: {
          publicRef: true,
          status: true,
          checkedInAt: true,
          venue: { select: { listingId: true } },
        },
      }),
      this.prisma.foodOrder.findFirst({
        where,
        select: {
          publicRef: true,
          status: true,
          deliveredAt: true,
          venue: { select: { listingId: true } },
        },
      }),
      this.prisma.offeringBooking.findFirst({
        where,
        select: {
          publicRef: true,
          status: true,
          checkedInAt: true,
          updatedAt: true,
          listingId: true,
        },
      }),
      this.prisma.photoJob.findFirst({ where, select: { publicRef: true } }),
      this.prisma.rideJob.findFirst({ where, select: { publicRef: true } }),
    ]);

    if (order) {
      const hotel = order.hotelBookings[0];
      if (hotel) {
        return {
          ref: order.publicRef,
          progress: orderProgress(order.status, order.hotelBookings),
          listingId: hotel.hotel.listingId,
        };
      }
      return {
        ref: order.publicRef,
        progress: orderProgress(order.status, order.items),
        listingId: order.items[0]?.sunbed.beachPoint.listingId ?? null,
      };
    }
    if (reservation) {
      return {
        ref: reservation.publicRef,
        progress: reservationProgress(reservation.status, reservation.checkedInAt),
        listingId: reservation.venue.listingId,
      };
    }
    if (foodOrder) {
      return {
        ref: foodOrder.publicRef,
        progress: foodOrderProgress(foodOrder.status, foodOrder.deliveredAt),
        listingId: foodOrder.venue.listingId,
      };
    }
    if (offering) {
      return {
        ref: offering.publicRef,
        progress: offeringProgress(offering.status, offering.checkedInAt, offering.updatedAt),
        listingId: offering.listingId,
      };
    }
    // Photo jobs keep their own review on the job; rides have no listing yet.
    const other = photoJob ?? rideJob;
    if (other) return { ref: other.publicRef, progress: { state: 'PENDING' }, listingId: null };
    return null;
  }

  // -------------------------------------------------------------- provider

  async providerList(actor: Actor, status?: ReviewStatus): Promise<ProviderReviewDto[]> {
    const scope = await this.scope.providerScope(actor);
    if (scope !== null && scope.length === 0) return [];
    const rows = await this.prisma.review.findMany({
      where: {
        ...(scope === null ? {} : { providerId: { in: scope } }),
        ...(status ? { status } : {}),
      },
      include: REVIEW_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: STAFF_PAGE,
    });
    return rows.map(toProvider);
  }

  async reply(actor: Actor, id: string, dto: ReplyReviewDto): Promise<ProviderReviewDto> {
    const scope = await this.scope.providerScope(actor);
    if (!UUID_RE.test(id)) throw notFound('Review not found.');
    const review = await this.prisma.review.findFirst({
      where: { id, ...(scope === null ? {} : { providerId: { in: scope } }) },
      select: {
        id: true,
        status: true,
        reply: true,
        touristId: true,
        bookingRef: true,
        listing: { select: { title: true } },
      },
    });
    // Another provider's review answers 404, like a missing one.
    if (!review) throw notFound('Review not found.');
    if (review.reply !== null) throw conflict('This review already has a reply.');
    if (review.status !== 'PUBLISHED') throw conflict('Hidden reviews cannot be replied to.');

    await this.prisma.$transaction(async (tx) => {
      // Conditional write: two replies racing leave exactly one.
      const updated = await tx.review.updateMany({
        where: { id, reply: null, status: 'PUBLISHED' },
        data: { reply: dto.reply, repliedAt: new Date() },
      });
      if (updated.count !== 1) throw conflict('This review already has a reply.');
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.REVIEW_REPLIED,
          entityType: 'review',
          entityId: id,
          details: { bookingRef: review.bookingRef },
        },
        tx,
      );
      await this.notifications.notify(
        {
          userId: review.touristId,
          kind: 'SYSTEM',
          title: 'Your review has a reply',
          body: `${review.listing.title} replied to your review.`,
          link: `/trips/${encodeURIComponent(review.bookingRef)}`,
        },
        tx,
      );
    });
    const row = await this.prisma.review.findUniqueOrThrow({
      where: { id },
      include: REVIEW_INCLUDE,
    });
    return toProvider(row);
  }

  // ----------------------------------------------------------------- admin

  async adminList(status?: ReviewStatus): Promise<AdminReviewDto[]> {
    const rows = await this.prisma.review.findMany({
      where: status ? { status } : {},
      include: REVIEW_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: STAFF_PAGE,
    });
    return rows.map(toAdmin);
  }

  async hide(actor: Actor, id: string, dto: HideReviewDto): Promise<AdminReviewDto> {
    if (!UUID_RE.test(id)) throw notFound('Review not found.');
    const review = await this.prisma.review.findUnique({
      where: { id },
      select: { id: true, listingId: true, touristId: true, bookingRef: true, status: true },
    });
    if (!review) throw notFound('Review not found.');
    if (review.status === 'HIDDEN') throw conflict('This review is already hidden.');

    await this.prisma.$transaction(async (tx) => {
      await lockListing(tx, review.listingId);
      const updated = await tx.review.updateMany({
        where: { id, status: 'PUBLISHED' },
        data: { status: 'HIDDEN', hiddenReason: dto.reason, hiddenAt: new Date() },
      });
      if (updated.count !== 1) throw conflict('This review is already hidden.');
      await recalculateListingRating(tx, review.listingId);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.REVIEW_HIDDEN,
          entityType: 'review',
          entityId: id,
          details: {
            bookingRef: review.bookingRef,
            listingId: review.listingId,
            reason: dto.reason,
          },
        },
        tx,
      );
      await this.notifications.notify(
        {
          userId: review.touristId,
          kind: 'SYSTEM',
          title: 'Your review was hidden',
          body: 'The Coastline team hid your review because it did not meet the review guidelines.',
          link: `/trips/${encodeURIComponent(review.bookingRef)}`,
        },
        tx,
      );
    });
    const row = await this.prisma.review.findUniqueOrThrow({
      where: { id },
      include: REVIEW_INCLUDE,
    });
    return toAdmin(row);
  }
}

// ------------------------------------------------------------------ helpers

async function lockListing(tx: Prisma.TransactionClient, listingId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM listings WHERE id = ${listingId}::uuid FOR UPDATE`;
}

/** Recomputes `rating_avg` / `rating_count` from published reviews. Call with the listing locked. */
async function recalculateListingRating(
  tx: Prisma.TransactionClient,
  listingId: string,
): Promise<void> {
  const agg = await tx.review.aggregate({
    where: { listingId, status: 'PUBLISHED' },
    _sum: { rating: true },
    _count: { _all: true },
  });
  await tx.listing.update({
    where: { id: listingId },
    data: ratingSummary(agg._sum.rating ?? 0, agg._count._all),
  });
}

function listingRef(listing: {
  publicId: string;
  slug: string;
  title: string;
  titleBn: string | null;
}): ReviewListingRefDto {
  return {
    publicId: listing.publicId,
    slug: listing.slug,
    title: listing.title,
    titleBn: listing.titleBn,
  };
}

function toPublic(row: ReviewRow): PublicReviewDto {
  return {
    id: row.id,
    rating: row.rating,
    body: row.body,
    authorName: firstName(row.tourist.name),
    reply: row.reply,
    repliedAt: row.repliedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toOwn(row: ReviewRow): OwnReviewDto {
  return {
    ...toPublic(row),
    bookingRef: row.bookingRef,
    status: row.status,
    listing: listingRef(row.listing),
  };
}

function toProvider(row: ReviewRow): ProviderReviewDto {
  return {
    id: row.id,
    bookingRef: row.bookingRef,
    rating: row.rating,
    body: row.body,
    authorName: firstName(row.tourist.name),
    reply: row.reply,
    repliedAt: row.repliedAt?.toISOString() ?? null,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    listing: listingRef(row.listing),
    canReply: row.reply === null && row.status === 'PUBLISHED',
  };
}

function toAdmin(row: ReviewRow): AdminReviewDto {
  return {
    ...toProvider(row),
    canReply: false,
    provider: row.provider,
    hiddenReason: row.hiddenReason,
    hiddenAt: row.hiddenAt?.toISOString() ?? null,
  };
}

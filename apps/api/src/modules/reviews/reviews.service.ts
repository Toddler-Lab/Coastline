import { Injectable } from '@nestjs/common';
import {
  REVIEW_LIMITS,
  type AdminReviewDto,
  type CreateReviewRequest,
  type ListingReviewsPageDto,
  type OwnReviewDto,
  type ProviderReviewDto,
  type ProviderReviewsDto,
  type ProviderReviewsPageDto,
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
import {
  firstName,
  foodOrderProgress,
  offeringProgress,
  orderProgress,
  photoJobProgress,
  ratingSummary,
  reservationProgress,
  reviewEligibility,
  rideJobProgress,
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

type BookingKind = 'order' | 'reservation' | 'food' | 'offering' | 'photo' | 'ride';

/** A tourist's booking from any engine, reduced to what reviewing needs. */
interface ResolvedBooking {
  ref: string;
  kind: BookingKind;
  progress: BookingProgress;
  /** Set for engines that book a listing (stays, dining, sunbeds, activities). */
  listingId: string | null;
  /** Set for engines without a listing (photo jobs, rides). */
  providerId: string | null;
}

/** What a review rates: the listing (if any) and always its provider. */
interface Subject {
  listing: { id: string; title: string; ref: ReviewListingRefDto } | null;
  provider: { id: string; publicId: string; name: string };
}

const MESSAGES: Record<string, string> = {
  ALREADY_REVIEWED: 'This booking has already been reviewed.',
  NO_LISTING: 'This booking cannot be reviewed.',
  NOT_REVIEWABLE: 'Cancelled, expired and no-show bookings cannot be reviewed.',
  NOT_COMPLETED: 'You can review a booking once it is completed.',
  WINDOW_CLOSED: `Reviews close ${REVIEW_LIMITS.windowDays} days after the booking completes.`,
};

/**
 * Reviews (WP-25, workflows.md section 9, api.md).
 *
 * One review system for every booking type. Only the booking's tourist
 * reviews it, once, within 14 days of completion. Listing and provider always
 * come from the database, never from the client. Every write that changes
 * what is published recalculates the listing and provider ratings in the same
 * transaction, after locking those rows (listing first, then provider) so
 * concurrent writes cannot leave a stale aggregate.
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
    const page = await this.publishedPage({ listingId: listing.id }, query);
    return {
      listing: listingRef(listing),
      ratingAvg: listing.ratingAvg,
      ratingCount: listing.ratingCount,
      ...page,
    };
  }

  async providerReviews(
    key: string,
    query: { cursor?: string; limit?: number },
  ): Promise<ProviderReviewsPageDto> {
    const trimmed = key.trim();
    const provider = await this.prisma.provider.findFirst({
      where: {
        status: 'APPROVED',
        destination: { isActive: true },
        OR: [{ publicId: trimmed }, ...(UUID_RE.test(trimmed) ? [{ id: trimmed }] : [])],
      },
      select: { id: true, publicId: true, name: true, ratingAvg: true, ratingCount: true },
    });
    if (!provider) throw notFound('Provider not found.');
    const page = await this.publishedPage({ providerId: provider.id }, query);
    return {
      provider: { publicId: provider.publicId, name: provider.name },
      ratingAvg: provider.ratingAvg,
      ratingCount: provider.ratingCount,
      ...page,
    };
  }

  private async publishedPage(
    where: Prisma.ReviewWhereInput,
    query: { cursor?: string; limit?: number },
  ): Promise<{ reviews: PublicReviewDto[]; nextCursor: string | null }> {
    if (query.cursor !== undefined && !UUID_RE.test(query.cursor)) {
      throw validation('Invalid cursor.');
    }
    const take = query.limit ?? REVIEW_LIMITS.pageSize;
    const rows = await this.prisma.review.findMany({
      where: { ...where, status: 'PUBLISHED' },
      include: REVIEW_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, take);
    return {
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
    const [existing, subject] = await Promise.all([
      this.prisma.review.findUnique({
        where: { bookingRef: booking.ref },
        include: REVIEW_INCLUDE,
      }),
      this.subject(booking),
    ]);
    const result = reviewEligibility(booking.progress, {
      hasSubject: subject !== null,
      alreadyReviewed: existing !== null,
      now: new Date(),
    });
    return {
      bookingRef: booking.ref,
      eligible: result.eligible,
      reason: result.reason,
      reviewableUntil: result.reviewableUntil?.toISOString() ?? null,
      listing: subject?.listing?.ref ?? null,
      provider: subject
        ? { publicId: subject.provider.publicId, name: subject.provider.name }
        : null,
      review: existing ? toOwn(existing) : null,
    };
  }

  /**
   * Creates the review. Also used by the photo-job review endpoint, which
   * passes its optional comment through unchanged.
   */
  async create(actor: Actor, input: CreateReviewRequest): Promise<OwnReviewDto> {
    const booking = await this.resolveBooking(actor.id, input.bookingRef);
    // Someone else's booking answers exactly like a missing one.
    if (!booking) throw validation('Review one of your own bookings by its reference.');
    const [subject, existing] = await Promise.all([
      this.subject(booking),
      this.prisma.review.findUnique({ where: { bookingRef: booking.ref }, select: { id: true } }),
    ]);
    const result = reviewEligibility(booking.progress, {
      hasSubject: subject !== null,
      alreadyReviewed: existing !== null,
      now: new Date(),
    });
    if (!result.eligible || !subject) {
      const message = MESSAGES[result.reason ?? 'NO_LISTING']!;
      if (result.reason === 'ALREADY_REVIEWED') throw conflict(message);
      throw unprocessable(message, { reason: result.reason });
    }
    const body = input.body?.trim() ? input.body.trim() : null;
    const listingId = subject.listing?.id ?? null;
    const providerId = subject.provider.id;
    const about = subject.listing?.title ?? subject.provider.name;

    let reviewId: string;
    try {
      reviewId = await this.prisma.$transaction(async (tx) => {
        await lockSubject(tx, listingId, providerId);
        const now = new Date();
        const review = await tx.review.create({
          data: {
            bookingRef: booking.ref,
            listingId,
            providerId,
            touristId: actor.id,
            rating: input.rating,
            body,
            createdAt: now,
          },
          select: { id: true },
        });
        if (booking.kind === 'photo') {
          // Keep the job's own review fields in step for the photographer screens.
          await tx.photoJob.updateMany({
            where: { publicRef: booking.ref, reviewedAt: null },
            data: { rating: input.rating, reviewComment: body, reviewedAt: now },
          });
        }
        await recalculateRatings(tx, listingId, providerId);
        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.REVIEW_CREATED,
            entityType: 'review',
            entityId: review.id,
            details: { bookingRef: booking.ref, listingId, providerId, rating: input.rating },
          },
          tx,
        );
        await this.notifications.notifyProviderMembers(
          providerId,
          {
            kind: 'SYSTEM',
            title: 'New review',
            body: `${input.rating}★ review on ${about}.`,
            link: '/provider/reviews',
          },
          undefined,
          tx,
        );
        return review.id;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw conflict(MESSAGES.ALREADY_REVIEWED!);
      }
      throw error;
    }
    const row = await this.prisma.review.findUniqueOrThrow({
      where: { id: reviewId },
      include: REVIEW_INCLUDE,
    });
    return toOwn(row);
  }

  private async subject(booking: ResolvedBooking): Promise<Subject | null> {
    if (booking.listingId) {
      const listing = await this.prisma.listing.findUnique({
        where: { id: booking.listingId },
        select: {
          id: true,
          publicId: true,
          slug: true,
          title: true,
          titleBn: true,
          provider: { select: { id: true, publicId: true, name: true } },
        },
      });
      if (!listing) return null;
      return {
        listing: { id: listing.id, title: listing.title, ref: listingRef(listing) },
        provider: listing.provider,
      };
    }
    if (booking.providerId) {
      const provider = await this.prisma.provider.findUnique({
        where: { id: booking.providerId },
        select: { id: true, publicId: true, name: true },
      });
      return provider ? { listing: null, provider } : null;
    }
    return null;
  }

  /**
   * Finds the caller's booking by reference in every engine. Another
   * tourist's booking is indistinguishable from a missing one.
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
      this.prisma.photoJob.findFirst({
        where,
        select: { publicRef: true, status: true, settledAt: true, providerId: true },
      }),
      this.prisma.rideJob.findFirst({
        where,
        select: {
          publicRef: true,
          status: true,
          completedAt: true,
          settledAt: true,
          providerId: true,
        },
      }),
    ]);

    const listed = (
      kind: BookingKind,
      publicRef: string,
      progress: BookingProgress,
      listingId: string | null,
    ): ResolvedBooking => ({ ref: publicRef, kind, progress, listingId, providerId: null });

    if (order) {
      const hotel = order.hotelBookings[0];
      return hotel
        ? listed(
            'order',
            order.publicRef,
            orderProgress(order.status, order.hotelBookings),
            hotel.hotel.listingId,
          )
        : listed(
            'order',
            order.publicRef,
            orderProgress(order.status, order.items),
            order.items[0]?.sunbed.beachPoint.listingId ?? null,
          );
    }
    if (reservation) {
      return listed(
        'reservation',
        reservation.publicRef,
        reservationProgress(reservation.status, reservation.checkedInAt),
        reservation.venue.listingId,
      );
    }
    if (foodOrder) {
      return listed(
        'food',
        foodOrder.publicRef,
        foodOrderProgress(foodOrder.status, foodOrder.deliveredAt),
        foodOrder.venue.listingId,
      );
    }
    if (offering) {
      return listed(
        'offering',
        offering.publicRef,
        offeringProgress(offering.status, offering.checkedInAt, offering.updatedAt),
        offering.listingId,
      );
    }
    if (photoJob) {
      return {
        ref: photoJob.publicRef,
        kind: 'photo',
        progress: photoJobProgress(photoJob.status, photoJob.settledAt),
        listingId: null,
        providerId: photoJob.providerId,
      };
    }
    if (rideJob) {
      return {
        ref: rideJob.publicRef,
        kind: 'ride',
        progress: rideJobProgress(rideJob.status, rideJob.completedAt, rideJob.settledAt),
        listingId: null,
        providerId: rideJob.providerId,
      };
    }
    return null;
  }

  // -------------------------------------------------------------- provider

  async providerList(actor: Actor, status?: ReviewStatus): Promise<ProviderReviewsDto> {
    const scope = await this.scope.providerScope(actor);
    if (scope !== null && scope.length === 0) return { providers: [], reviews: [] };
    const inScope = scope === null ? {} : { id: { in: scope } };
    const [providers, rows] = await Promise.all([
      this.prisma.provider.findMany({
        where: inScope,
        select: { publicId: true, name: true, ratingAvg: true, ratingCount: true },
        orderBy: { name: 'asc' },
        take: STAFF_PAGE,
      }),
      this.prisma.review.findMany({
        where: {
          ...(scope === null ? {} : { providerId: { in: scope } }),
          ...(status ? { status } : {}),
        },
        include: REVIEW_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: STAFF_PAGE,
      }),
    ]);
    return { providers, reviews: rows.map(toProvider) };
  }

  async reply(actor: Actor, id: string, reply: string): Promise<ProviderReviewDto> {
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
        provider: { select: { name: true } },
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
        data: { reply, repliedAt: new Date() },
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
          body: `${review.listing?.title ?? review.provider.name} replied to your review.`,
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

  async hide(actor: Actor, id: string, reason: string): Promise<AdminReviewDto> {
    return this.moderate(actor, id, reason, 'HIDDEN');
  }

  /** Puts a hidden review back, e.g. after an appeal. The hide stays in the audit log. */
  async restore(actor: Actor, id: string, reason: string): Promise<AdminReviewDto> {
    return this.moderate(actor, id, reason, 'PUBLISHED');
  }

  private async moderate(
    actor: Actor,
    id: string,
    reason: string,
    to: ReviewStatus,
  ): Promise<AdminReviewDto> {
    if (!UUID_RE.test(id)) throw notFound('Review not found.');
    const from: ReviewStatus = to === 'HIDDEN' ? 'PUBLISHED' : 'HIDDEN';
    const already = to === 'HIDDEN' ? 'This review is already hidden.' : 'This review is visible.';
    const review = await this.prisma.review.findUnique({
      where: { id },
      select: {
        listingId: true,
        providerId: true,
        touristId: true,
        bookingRef: true,
        status: true,
      },
    });
    if (!review) throw notFound('Review not found.');
    if (review.status !== from) throw conflict(already);

    await this.prisma.$transaction(async (tx) => {
      await lockSubject(tx, review.listingId, review.providerId);
      const updated = await tx.review.updateMany({
        where: { id, status: from },
        data:
          to === 'HIDDEN'
            ? { status: 'HIDDEN', hiddenReason: reason, hiddenAt: new Date() }
            : { status: 'PUBLISHED', hiddenReason: null, hiddenAt: null },
      });
      if (updated.count !== 1) throw conflict(already);
      await recalculateRatings(tx, review.listingId, review.providerId);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: to === 'HIDDEN' ? AuditActions.REVIEW_HIDDEN : AuditActions.REVIEW_RESTORED,
          entityType: 'review',
          entityId: id,
          details: {
            bookingRef: review.bookingRef,
            listingId: review.listingId,
            providerId: review.providerId,
            reason,
          },
        },
        tx,
      );
      await this.notifications.notify(
        {
          userId: review.touristId,
          kind: 'SYSTEM',
          title: to === 'HIDDEN' ? 'Your review was hidden' : 'Your review is visible again',
          body:
            to === 'HIDDEN'
              ? 'The Coastline team hid your review because it did not meet the review guidelines.'
              : 'The Coastline team reviewed your review again and published it.',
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

/** Always listing first, then provider, so concurrent writers never deadlock. */
async function lockSubject(
  tx: Prisma.TransactionClient,
  listingId: string | null,
  providerId: string,
): Promise<void> {
  if (listingId) {
    await tx.$queryRaw`SELECT id FROM listings WHERE id = ${listingId}::uuid FOR UPDATE`;
  }
  await tx.$queryRaw`SELECT id FROM providers WHERE id = ${providerId}::uuid FOR UPDATE`;
}

/**
 * Recomputes listing and provider ratings from published reviews (rating-only
 * reviews included) and mirrors the provider rating onto its photographer
 * profile. Call with the rows locked.
 */
async function recalculateRatings(
  tx: Prisma.TransactionClient,
  listingId: string | null,
  providerId: string,
): Promise<void> {
  if (listingId) {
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
  const agg = await tx.review.aggregate({
    where: { providerId, status: 'PUBLISHED' },
    _sum: { rating: true },
    _count: { _all: true },
  });
  const summary = ratingSummary(agg._sum.rating ?? 0, agg._count._all);
  await tx.provider.update({ where: { id: providerId }, data: summary });
  await tx.photographerProfile.updateMany({
    where: { providerId },
    data: { rating: summary.ratingAvg, reviewCount: summary.ratingCount },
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
    listing: row.listing ? listingRef(row.listing) : null,
    provider: { publicId: row.provider.publicId, name: row.provider.name },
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
    listing: row.listing ? listingRef(row.listing) : null,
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

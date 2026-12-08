import { Injectable } from '@nestjs/common';
import type {
  PhotographerDetailDto,
  PhotographerSummaryDto,
  PhotoJobDto,
  QuoteRequestDto,
  BidDto,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
  validation,
} from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import { PaymentsService } from '../payments/payments.service';
import { WorkspaceScopeService } from '../workspaces/workspace-scope.service';
import { ReviewsService } from '../reviews/reviews.service';
import type {
  AcceptBidDto,
  CounterBidDto,
  CreateQuoteRequestDto,
  DeliverJobDto,
  DirectBookPhotographerDto,
  DisputeJobDto,
  PhotographerListQueryDto,
  ResolveDisputeDto,
  ReviewJobDto,
  SelectJobPhotosDto,
  SendJobMessageDto,
  SubmitBidDto,
  UpdateBidDto,
  UpdatePhotographerProfileDto,
} from './dto/photographers.dto';
import {
  AUTO_SETTLE_HOURS,
  computeDepositMinor,
  computeEstimatedTotal,
  computeFinalTotal,
  generatePublicRef,
  REQUEST_EXPIRE_GRACE_HOURS,
} from './photographers.pricing';
import {
  serializeBid,
  serializePhotoJob,
  serializePhotographerDetail,
  serializePhotographerSummary,
  serializeQuoteRequestForProvider,
  serializeQuoteRequestForTourist,
} from './photographers.serializer';

const PHOTOGRAPHER_INCLUDE = {
  provider: { include: { destination: true } },
  spot: true,
  packages: true,
} satisfies Prisma.PhotographerProfileInclude;

const QUOTE_REQUEST_INCLUDE = {
  destination: true,
  spot: true,
  bids: {
    include: {
      provider: { include: { photographerProfile: true } },
      counter: true,
    },
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.QuoteRequestInclude;

const PHOTO_JOB_INCLUDE = {
  tourist: true,
  provider: { include: { destination: true } },
  photographer: { include: { spot: true } },
  package: true,
  request: true,
  previews: true,
  messages: { include: { sender: true } },
  payments: true,
} satisfies Prisma.PhotoJobInclude;

@Injectable()
export class PhotographersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
    private readonly scope: WorkspaceScopeService,
    private readonly reviews: ReviewsService,
  ) {}

  /* ------------------------------------------------------------------------ */
  /* Public / Tourist Discovery & Direct Booking (WP-26)                      */
  /* ------------------------------------------------------------------------ */

  async listPhotographers(query: PhotographerListQueryDto): Promise<PhotographerSummaryDto[]> {
    const profiles = await this.prisma.photographerProfile.findMany({
      where: {
        isPublished: true,
        provider: {
          status: 'APPROVED',
          ...(query.destination ? { destination: { slug: query.destination } } : {}),
        },
        ...(query.style ? { styles: { has: query.style } } : {}),
      },
      include: PHOTOGRAPHER_INCLUDE,
    });

    let summaries = profiles.map(serializePhotographerSummary);

    if (query.q && query.q.trim().length > 0) {
      const needle = query.q.trim().toLowerCase();
      summaries = summaries.filter((p) =>
        `${p.name} ${p.destinationName} ${p.spotName ?? ''} ${p.specialty}`
          .toLowerCase()
          .includes(needle),
      );
    }

    if (query.maxBudgetMinor !== undefined) {
      summaries = summaries.filter((p) => p.startingPriceMinor <= query.maxBudgetMinor!);
    }

    if (query.sort === 'rating') {
      summaries.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    } else if (query.sort === 'response') {
      summaries.sort((a, b) => a.responseMinutes - b.responseMinutes);
    } else {
      summaries.sort((a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating);
    }

    return summaries;
  }

  async getPhotographer(publicId: string): Promise<PhotographerDetailDto> {
    const profile = await this.prisma.photographerProfile.findFirst({
      where: {
        publicId,
        isPublished: true,
        provider: { status: 'APPROVED' },
      },
      include: PHOTOGRAPHER_INCLUDE,
    });
    if (!profile) {
      throw notFound(`Photographer ${publicId} not found.`);
    }
    return serializePhotographerDetail(profile);
  }

  async directBook(
    actor: Actor,
    publicId: string,
    dto: DirectBookPhotographerDto,
  ): Promise<PhotoJobDto> {
    const profile = await this.prisma.photographerProfile.findFirst({
      where: {
        publicId,
        isPublished: true,
        provider: { status: 'APPROVED' },
      },
      include: { packages: true },
    });
    if (!profile) {
      throw notFound(`Photographer ${publicId} not found.`);
    }

    const pkg = profile.packages.find((p) => p.id === dto.packageId && p.isActive);
    if (!pkg) {
      throw notFound('Selected photography package not found.');
    }

    const estimatedTotalMinor = computeEstimatedTotal(
      pkg.priceUnit,
      pkg.unitPriceMinor,
      pkg.includedCount,
      pkg.extraUnitPriceMinor,
      pkg.includedCount,
    );
    const depositMinor = computeDepositMinor(estimatedTotalMinor);

    const jobId = await this.prisma.$transaction(async (tx) => {
      const publicRef = generatePublicRef('PJOB');
      const created = await tx.photoJob.create({
        data: {
          publicRef,
          touristId: actor.id,
          providerId: profile.providerId,
          photographerId: profile.id,
          packageId: pkg.id,
          shootDate: dto.shootDate,
          timeSlot: dto.timeSlot,
          priceUnit: pkg.priceUnit,
          unitPriceMinor: pkg.unitPriceMinor,
          includedCount: pkg.includedCount,
          extraUnitPriceMinor: pkg.extraUnitPriceMinor,
          depositMinor,
          estimatedTotalMinor,
          status: 'PENDING_PAYMENT',
          checkoutPurpose: 'DEPOSIT',
          holdExpiresAt: new Date(Date.now() + 10 * 60_000),
          currency: pkg.currency,
        },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PHOTO_JOB_CREATED,
          entityType: 'photo_job',
          entityId: created.id,
          details: {
            publicRef,
            bookingMode: profile.bookingMode,
            depositMinor,
            estimatedTotalMinor,
          },
        },
        tx,
      );

      return created.id;
    });

    return this.loadJobOrThrow(jobId);
  }

  /* ------------------------------------------------------------------------ */
  /* Quote Requests, Sealed Bids & Counters (WP-27)                           */
  /* ------------------------------------------------------------------------ */

  async createQuoteRequest(actor: Actor, dto: CreateQuoteRequestDto): Promise<QuoteRequestDto> {
    const destination = await this.prisma.destination.findFirst({
      where: { slug: dto.destinationSlug, isActive: true },
    });
    if (!destination) {
      throw notFound(`Destination ${dto.destinationSlug} not found.`);
    }

    let spotId: string | null = null;
    if (dto.spotSlug) {
      const spot = await this.prisma.spot.findFirst({
        where: { destinationId: destination.id, slug: dto.spotSlug, isActive: true },
      });
      if (!spot) {
        throw notFound(`Spot ${dto.spotSlug} not found in ${destination.name}.`);
      }
      spotId = spot.id;
    }

    const windowHours = dto.biddingWindowHours ?? 18;
    const bidsCloseAt = new Date(Date.now() + windowHours * 60 * 60 * 1000);

    const created = await this.prisma.$transaction(async (tx) => {
      const publicRef = generatePublicRef('REQ');
      const req = await tx.quoteRequest.create({
        data: {
          publicRef,
          touristId: actor.id,
          destinationId: destination.id,
          spotId,
          shootDate: dto.shootDate,
          timeWindow: dto.timeWindow,
          partySize: dto.partySize,
          style: dto.style,
          expectedCount: dto.expectedCount,
          budgetMinor: dto.budgetMinor ?? null,
          notes: dto.notes ?? null,
          bidsCloseAt,
          status: 'OPEN',
        },
        include: QUOTE_REQUEST_INCLUDE,
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.QUOTE_REQUEST_CREATED,
          entityType: 'quote_request',
          entityId: req.id,
          details: { publicRef, destinationSlug: destination.slug },
        },
        tx,
      );

      return req;
    });

    return serializeQuoteRequestForTourist(created);
  }

  async listTouristRequests(actor: Actor): Promise<QuoteRequestDto[]> {
    await this.expireStaleRequests();
    const requests = await this.prisma.quoteRequest.findMany({
      where: { touristId: actor.id },
      include: QUOTE_REQUEST_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return requests.map(serializeQuoteRequestForTourist);
  }

  async getTouristRequest(actor: Actor, ref: string): Promise<QuoteRequestDto> {
    await this.expireStaleRequests();
    const req = await this.prisma.quoteRequest.findUnique({
      where: { publicRef: ref },
      include: QUOTE_REQUEST_INCLUDE,
    });
    if (!req) {
      throw notFound(`Quote request ${ref} not found.`);
    }
    if (req.touristId !== actor.id && actor.role !== 'ADMIN') {
      throw forbidden('You do not have access to this quote request.');
    }
    return serializeQuoteRequestForTourist(req);
  }

  async cancelQuoteRequest(actor: Actor, ref: string): Promise<QuoteRequestDto> {
    const req = await this.prisma.quoteRequest.findUnique({
      where: { publicRef: ref },
      include: QUOTE_REQUEST_INCLUDE,
    });
    if (!req) {
      throw notFound(`Quote request ${ref} not found.`);
    }
    if (req.touristId !== actor.id && actor.role !== 'ADMIN') {
      throw forbidden('You do not have access to this quote request.');
    }
    if (req.status !== 'OPEN') {
      throw conflict(`Quote request is already ${req.status.toLowerCase()}.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bid.updateMany({
        where: { requestId: req.id, status: { in: ['ACTIVE', 'COUNTERED'] } },
        data: { status: 'CLOSED' },
      });

      const saved = await tx.quoteRequest.update({
        where: { id: req.id },
        data: { status: 'CANCELLED' },
        include: QUOTE_REQUEST_INCLUDE,
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.QUOTE_REQUEST_CANCELLED,
          entityType: 'quote_request',
          entityId: req.id,
          details: { publicRef: req.publicRef },
        },
        tx,
      );

      return saved;
    });

    return serializeQuoteRequestForTourist(updated);
  }

  async counterBid(actor: Actor, bidId: string, dto: CounterBidDto): Promise<BidDto> {
    const bid = await this.prisma.bid.findUnique({
      where: { id: bidId },
      include: {
        request: true,
        counter: true,
        provider: { include: { photographerProfile: true } },
      },
    });
    if (!bid) {
      throw notFound('Bid not found.');
    }
    if (bid.request.touristId !== actor.id) {
      throw forbidden('Only the requesting tourist can counter this bid.');
    }
    if (bid.request.status !== 'OPEN') {
      throw conflict('Cannot counter a bid on a closed request.');
    }
    if (bid.status !== 'ACTIVE') {
      throw conflict('Only an active bid can be countered.');
    }
    if (bid.counter) {
      throw conflict('Only one counter-offer is allowed per bid.');
    }

    const proposedTotalMinor = computeEstimatedTotal(
      bid.priceUnit,
      dto.proposedUnitPriceMinor,
      bid.includedCount,
      bid.extraUnitPriceMinor,
      bid.request.expectedCount,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bidCounter.create({
        data: {
          bidId: bid.id,
          proposedUnitPriceMinor: dto.proposedUnitPriceMinor,
          proposedTotalMinor,
          message: dto.message ?? null,
          status: 'PENDING',
        },
      });

      return tx.bid.update({
        where: { id: bid.id },
        data: { status: 'COUNTERED' },
        include: {
          provider: { include: { photographerProfile: true } },
          counter: true,
        },
      });
    });

    return serializeBid(updated);
  }

  async acceptBid(actor: Actor, bidId: string, dto: AcceptBidDto): Promise<PhotoJobDto> {
    await this.expireStaleRequests();

    const jobId = await this.prisma.$transaction(async (tx) => {
      // Lock the request row to prevent concurrent bid acceptance on the same request.
      const bid = await tx.bid.findUnique({
        where: { id: bidId },
        include: {
          request: true,
          counter: true,
          provider: { include: { photographerProfile: true } },
        },
      });
      if (!bid) {
        throw notFound('Bid not found.');
      }
      if (bid.request.touristId !== actor.id) {
        throw forbidden('Only the requesting tourist can accept this bid.');
      }

      // Claim the quote request atomically using an optimistic status guard.
      const claimed = await tx.quoteRequest.updateMany({
        where: { id: bid.requestId, status: 'OPEN' },
        data: { status: 'ACCEPTED' },
      });
      if (claimed.count !== 1) {
        throw conflict('This quote request is no longer open.');
      }

      if (bid.status !== 'ACTIVE' && bid.status !== 'COUNTERED') {
        throw conflict('This bid is no longer active.');
      }

      const profile = bid.provider.photographerProfile;
      if (!profile) {
        throw unprocessable('Bid provider does not have an active photographer profile.');
      }

      if (bid.counter && bid.counter.status === 'PENDING') {
        await tx.bidCounter.update({
          where: { id: bid.counter.id },
          data: { status: 'DECLINED' },
        });
      }

      await tx.bid.update({
        where: { id: bid.id },
        data: { status: 'ACCEPTED' },
      });

      await tx.bid.updateMany({
        where: {
          requestId: bid.requestId,
          id: { not: bid.id },
          status: { in: ['ACTIVE', 'COUNTERED'] },
        },
        data: { status: 'CLOSED' },
      });

      const depositMinor = computeDepositMinor(bid.estimatedTotalMinor);
      const publicRef = generatePublicRef('PJOB');

      const job = await tx.photoJob.create({
        data: {
          publicRef,
          touristId: actor.id,
          providerId: bid.providerId,
          photographerId: profile.id,
          requestId: bid.requestId,
          bidId: bid.id,
          packageId: bid.packageId,
          shootDate: bid.request.shootDate,
          timeSlot: bid.request.timeWindow,
          priceUnit: bid.priceUnit,
          unitPriceMinor: bid.unitPriceMinor,
          includedCount: bid.includedCount,
          extraUnitPriceMinor: bid.extraUnitPriceMinor,
          depositMinor,
          estimatedTotalMinor: bid.estimatedTotalMinor,
          status: 'PENDING_PAYMENT',
          checkoutPurpose: 'DEPOSIT',
          holdExpiresAt: new Date(Date.now() + 10 * 60_000),
          currency: bid.currency,
        },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.BID_ACCEPTED,
          entityType: 'bid',
          entityId: bid.id,
          details: {
            requestRef: bid.request.publicRef,
            jobRef: publicRef,
            depositMinor,
          },
        },
        tx,
      );

      return job.id;
    });

    return this.loadJobOrThrow(jobId);
  }

  /* ------------------------------------------------------------------------ */
  /* Provider / Photographer Portal (WP-26, WP-27, WP-28)                     */
  /* ------------------------------------------------------------------------ */

  async getProviderProfile(actor: Actor): Promise<PhotographerDetailDto> {
    const profile = await this.requireProviderPhotographer(actor);
    return serializePhotographerDetail(profile);
  }

  async updateProviderProfile(
    actor: Actor,
    dto: UpdatePhotographerProfileDto,
  ): Promise<PhotographerDetailDto> {
    const profile = await this.requireProviderPhotographer(actor, true);

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.photographerProfile.update({
        where: { id: profile.id },
        data: {
          ...(dto.specialty !== undefined ? { specialty: dto.specialty } : {}),
          ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
          ...(dto.languages !== undefined ? { languages: dto.languages } : {}),
          ...(dto.styles !== undefined ? { styles: dto.styles } : {}),
          ...(dto.bookingMode !== undefined ? { bookingMode: dto.bookingMode } : {}),
          ...(dto.responseMinutes !== undefined ? { responseMinutes: dto.responseMinutes } : {}),
          ...(dto.isPublished !== undefined ? { isPublished: dto.isPublished } : {}),
        },
        include: PHOTOGRAPHER_INCLUDE,
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PHOTOGRAPHER_PROFILE_UPDATED,
          entityType: 'photographer_profile',
          entityId: profile.id,
        },
        tx,
      );

      return saved;
    });

    return serializePhotographerDetail(updated);
  }

  async listProviderRequests(actor: Actor): Promise<QuoteRequestDto[]> {
    await this.expireStaleRequests();
    if (actor.role !== 'ADMIN') {
      await this.requireProviderPhotographer(actor);
    }
    const providers = await this.getActorProviders(actor);
    if (providers.length === 0 && actor.role !== 'ADMIN') {
      return [];
    }
    const destinationIds = [...new Set(providers.map((p) => p.destinationId))];
    const providerIds = providers.map((p) => p.id);

    const requests = await this.prisma.quoteRequest.findMany({
      where: {
        status: 'OPEN',
        ...(actor.role === 'ADMIN' && destinationIds.length === 0
          ? {}
          : { destinationId: { in: destinationIds } }),
        bidsCloseAt: { gt: new Date() },
      },
      include: QUOTE_REQUEST_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return requests.map((r) => serializeQuoteRequestForProvider(r, providerIds));
  }

  async submitBid(actor: Actor, requestRef: string, dto: SubmitBidDto): Promise<BidDto> {
    await this.expireStaleRequests();
    const profile = await this.requireProviderPhotographer(actor, true);

    const req = await this.prisma.quoteRequest.findUnique({
      where: { publicRef: requestRef },
    });
    if (!req) {
      throw notFound(`Quote request ${requestRef} not found.`);
    }
    if (req.status !== 'OPEN' || req.bidsCloseAt <= new Date()) {
      throw conflict('Bidding window for this request is closed.');
    }
    if (req.destinationId !== profile.provider.destinationId) {
      throw forbidden('You can only bid on requests in your destination.');
    }

    const existing = await this.prisma.bid.findFirst({
      where: {
        requestId: req.id,
        providerId: profile.providerId,
        status: { in: ['ACTIVE', 'COUNTERED'] },
      },
    });
    if (existing) {
      throw conflict('You already have an active bid on this request.');
    }

    const extraUnitPriceMinor = dto.extraUnitPriceMinor ?? 0;
    const estimatedTotalMinor = computeEstimatedTotal(
      dto.priceUnit,
      dto.unitPriceMinor,
      dto.includedCount,
      extraUnitPriceMinor,
      req.expectedCount,
    );

    const created = await this.prisma.bid.create({
      data: {
        requestId: req.id,
        providerId: profile.providerId,
        packageId: dto.packageId ?? null,
        priceUnit: dto.priceUnit,
        unitPriceMinor: dto.unitPriceMinor,
        includedCount: dto.includedCount,
        extraUnitPriceMinor,
        estimatedTotalMinor,
        deliveryHours: dto.deliveryHours ?? 24,
        message: dto.message ?? null,
        status: 'ACTIVE',
      },
      include: {
        provider: { include: { photographerProfile: true } },
        counter: true,
      },
    });

    return serializeBid(created);
  }

  async updateBid(actor: Actor, bidId: string, dto: UpdateBidDto): Promise<BidDto> {
    const providerIds = await this.getActorProviderIds(actor);
    const bid = await this.prisma.bid.findUnique({
      where: { id: bidId },
      include: { request: true },
    });
    if (!bid) {
      throw notFound('Bid not found.');
    }
    if (!providerIds.includes(bid.providerId) && actor.role !== 'ADMIN') {
      throw notFound('Bid not found.');
    }
    await this.scope.assertProvider(actor, bid.providerId, {
      serviceType: 'PHOTOGRAPHER',
      ownerOnly: 'Only the business owner can change quote prices.',
    });
    if (bid.status !== 'ACTIVE') {
      throw conflict('Only an active bid can be revised.');
    }
    if (bid.request.status !== 'OPEN' || bid.request.bidsCloseAt <= new Date()) {
      throw conflict('Bidding window is closed.');
    }

    const priceUnit = dto.priceUnit ?? bid.priceUnit;
    const unitPriceMinor = dto.unitPriceMinor ?? bid.unitPriceMinor;
    const includedCount = dto.includedCount ?? bid.includedCount;
    const extraUnitPriceMinor = dto.extraUnitPriceMinor ?? bid.extraUnitPriceMinor;
    const estimatedTotalMinor = computeEstimatedTotal(
      priceUnit,
      unitPriceMinor,
      includedCount,
      extraUnitPriceMinor,
      bid.request.expectedCount,
    );

    const updated = await this.prisma.bid.update({
      where: { id: bid.id },
      data: {
        priceUnit,
        unitPriceMinor,
        includedCount,
        extraUnitPriceMinor,
        estimatedTotalMinor,
        ...(dto.deliveryHours !== undefined ? { deliveryHours: dto.deliveryHours } : {}),
        ...(dto.message !== undefined ? { message: dto.message } : {}),
        revision: { increment: 1 },
      },
      include: {
        provider: { include: { photographerProfile: true } },
        counter: true,
      },
    });

    return serializeBid(updated);
  }

  async withdrawBid(actor: Actor, bidId: string): Promise<BidDto> {
    const providerIds = await this.getActorProviderIds(actor);
    const bid = await this.prisma.bid.findUnique({ where: { id: bidId } });
    if (!bid) {
      throw notFound('Bid not found.');
    }
    if (!providerIds.includes(bid.providerId) && actor.role !== 'ADMIN') {
      throw notFound('Bid not found.');
    }
    await this.scope.assertProvider(actor, bid.providerId, {
      serviceType: 'PHOTOGRAPHER',
      ownerOnly: 'Only the business owner can withdraw quotes.',
    });
    if (bid.status !== 'ACTIVE' && bid.status !== 'COUNTERED') {
      throw conflict('Only an active or countered bid can be withdrawn.');
    }

    const updated = await this.prisma.bid.update({
      where: { id: bid.id },
      data: { status: 'WITHDRAWN' },
      include: {
        provider: { include: { photographerProfile: true } },
        counter: true,
      },
    });
    return serializeBid(updated);
  }

  async respondToCounter(
    actor: Actor,
    counterId: string,
    decision: 'accept' | 'decline',
  ): Promise<BidDto> {
    const providerIds = await this.getActorProviderIds(actor);
    const counter = await this.prisma.bidCounter.findUnique({
      where: { id: counterId },
      include: { bid: true },
    });
    if (!counter) {
      throw notFound('Counter-offer not found.');
    }
    if (!providerIds.includes(counter.bid.providerId) && actor.role !== 'ADMIN') {
      throw notFound('Bid not found.');
    }
    await this.scope.assertProvider(actor, counter.bid.providerId, {
      serviceType: 'PHOTOGRAPHER',
      ownerOnly: 'Only the business owner can change quote prices.',
    });
    if (counter.status !== 'PENDING') {
      throw conflict('This counter-offer has already been resolved.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bidCounter.update({
        where: { id: counter.id },
        data: { status: decision === 'accept' ? 'ACCEPTED' : 'DECLINED' },
      });

      return tx.bid.update({
        where: { id: counter.bidId },
        data: {
          status: 'ACTIVE',
          ...(decision === 'accept'
            ? {
                unitPriceMinor: counter.proposedUnitPriceMinor,
                estimatedTotalMinor: counter.proposedTotalMinor,
                revision: { increment: 1 },
              }
            : {}),
        },
        include: {
          provider: { include: { photographerProfile: true } },
          counter: true,
        },
      });
    });

    return serializeBid(updated);
  }

  /* ------------------------------------------------------------------------ */
  /* Jobs, Delivery, Selection, Settlement & Disputes (WP-28)                 */
  /* ------------------------------------------------------------------------ */

  async listTouristJobs(actor: Actor): Promise<PhotoJobDto[]> {
    await this.autoSettleDeliveredJobs();
    const jobs = await this.prisma.photoJob.findMany({
      where: { touristId: actor.id },
      include: PHOTO_JOB_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return jobs.map(serializePhotoJob);
  }

  async listProviderJobs(actor: Actor): Promise<PhotoJobDto[]> {
    await this.autoSettleDeliveredJobs();
    if (actor.role !== 'ADMIN') {
      await this.requireProviderPhotographer(actor);
    }
    const providerIds = await this.getActorProviderIds(actor);
    if (providerIds.length === 0 && actor.role !== 'ADMIN') {
      return [];
    }
    const jobs = await this.prisma.photoJob.findMany({
      where: actor.role === 'ADMIN' ? {} : { providerId: { in: providerIds } },
      include: PHOTO_JOB_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return jobs.map(serializePhotoJob);
  }

  async getJob(actor: Actor, ref: string): Promise<PhotoJobDto> {
    await this.autoSettleDeliveredJobs();
    const job = await this.prisma.photoJob.findUnique({
      where: { publicRef: ref },
      include: PHOTO_JOB_INCLUDE,
    });
    if (!job) {
      throw notFound(`Photography job ${ref} not found.`);
    }
    await this.assertCanViewJob(actor, job.touristId, job.providerId);
    return serializePhotoJob(job);
  }

  async approveJob(actor: Actor, ref: string): Promise<PhotoJobDto> {
    const job = await this.requireProviderJob(actor, ref);
    if (job.status !== 'AWAITING_APPROVAL') {
      throw conflict('Only jobs awaiting approval can be approved.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.photoJob.update({
        where: { id: job.id },
        data: { status: 'SCHEDULED' },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PHOTO_JOB_APPROVED,
          entityType: 'photo_job',
          entityId: job.id,
          details: { publicRef: job.publicRef },
        },
        tx,
      );
    });

    return this.loadJobOrThrow(job.id);
  }

  async declineJob(actor: Actor, ref: string): Promise<PhotoJobDto> {
    const job = await this.requireProviderJob(actor, ref);
    if (job.status !== 'AWAITING_APPROVAL') {
      throw conflict('Only jobs awaiting approval can be declined.');
    }

    await this.prisma.$transaction(async (tx) => {
      if (job.depositMinor > 0) {
        await this.payments.refund(tx, {
          target: { photoJobId: job.id },
          amountMinor: job.depositMinor,
          currency: job.currency,
          reference: `${job.publicRef}-DECLINE-REF`,
        });
      }
      await tx.photoJob.update({
        where: { id: job.id },
        data: { status: 'CANCELLED' },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PHOTO_JOB_DECLINED,
          entityType: 'photo_job',
          entityId: job.id,
          details: { publicRef: job.publicRef, refundedMinor: job.depositMinor },
        },
        tx,
      );
    });

    return this.loadJobOrThrow(job.id);
  }

  async startJob(actor: Actor, ref: string): Promise<PhotoJobDto> {
    const job = await this.requireProviderJob(actor, ref);
    if (job.status !== 'SCHEDULED') {
      throw conflict('Only scheduled jobs can be started.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.photoJob.update({
        where: { id: job.id },
        data: { status: 'IN_PROGRESS' },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PHOTO_JOB_STARTED,
          entityType: 'photo_job',
          entityId: job.id,
          details: { publicRef: job.publicRef },
        },
        tx,
      );
    });

    return this.loadJobOrThrow(job.id);
  }

  async deliverJob(actor: Actor, ref: string, dto: DeliverJobDto): Promise<PhotoJobDto> {
    const job = await this.requireProviderJob(actor, ref);
    if (job.status !== 'SCHEDULED' && job.status !== 'IN_PROGRESS') {
      throw conflict('Job must be scheduled or in progress to deliver previews.');
    }

    const hasLink = Boolean(dto.deliveryLink && dto.deliveryLink.trim().length > 0);
    const hasPreviews = Boolean(dto.previews && dto.previews.length > 0);
    if (!hasLink && !hasPreviews) {
      throw validation('Provide either a delivery link or preview images.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.jobPreview.deleteMany({ where: { jobId: job.id } });
      if (dto.previews && dto.previews.length > 0) {
        await tx.jobPreview.createMany({
          data: dto.previews.map((p, index) => ({
            jobId: job.id,
            imageUrl: p.imageUrl,
            caption: p.caption ?? null,
            sortOrder: index,
            selected: false,
          })),
        });
      }

      await tx.photoJob.update({
        where: { id: job.id },
        data: {
          deliveredCount: dto.deliveredCount,
          deliveryLink: dto.deliveryLink?.trim() ?? null,
          deliveredAt: new Date(),
          status: 'DELIVERED',
        },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PHOTO_JOB_DELIVERED,
          entityType: 'photo_job',
          entityId: job.id,
          details: {
            publicRef: job.publicRef,
            deliveredCount: dto.deliveredCount,
            previewCount: dto.previews?.length ?? 0,
          },
        },
        tx,
      );
    });

    return this.loadJobOrThrow(job.id);
  }

  async selectJobPhotos(actor: Actor, ref: string, dto: SelectJobPhotosDto): Promise<PhotoJobDto> {
    const job = await this.prisma.photoJob.findUnique({
      where: { publicRef: ref },
      include: { previews: true },
    });
    if (!job) {
      throw notFound(`Photography job ${ref} not found.`);
    }
    if (job.touristId !== actor.id) {
      throw forbidden('Only the booking tourist can select photos and settle this job.');
    }
    if (job.status !== 'DELIVERED') {
      throw conflict('Photos can only be selected after delivery.');
    }

    let count = dto.selectedCount ?? job.deliveredCount ?? job.includedCount;
    if (dto.previewIds && dto.previewIds.length > 0) {
      const validIds = new Set(job.previews.map((p) => p.id));
      for (const id of dto.previewIds) {
        if (!validIds.has(id)) {
          throw validation(`Preview ${id} does not belong to this job.`);
        }
      }
      count = dto.previewIds.length;
    }

    const finalTotalMinor = computeFinalTotal(
      job.priceUnit,
      job.unitPriceMinor,
      job.includedCount,
      job.extraUnitPriceMinor,
      count,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM photo_jobs WHERE id = ${job.id}::uuid FOR UPDATE`;
      const current = await tx.photoJob.findUniqueOrThrow({ where: { id: job.id } });
      if (current.status !== 'DELIVERED' || current.holdExpiresAt)
        throw conflict('This selection is already being paid or settled.');
      if (dto.previewIds) {
        await tx.jobPreview.updateMany({
          where: { jobId: job.id },
          data: { selected: false },
        });
        if (dto.previewIds.length > 0) {
          await tx.jobPreview.updateMany({
            where: { jobId: job.id, id: { in: dto.previewIds } },
            data: { selected: true },
          });
        }
      }

      const diff = finalTotalMinor - job.depositMinor;
      if (diff < 0) {
        await this.payments.refund(tx, {
          target: { photoJobId: job.id },
          amountMinor: Math.abs(diff),
          currency: job.currency,
          reference: `${job.publicRef}-REF`,
        });
      }

      await tx.photoJob.update({
        where: { id: job.id },
        data: {
          selectedCount: count,
          finalTotalMinor,
          settledAt: diff <= 0 ? new Date() : null,
          status: diff <= 0 ? 'SETTLED' : 'DELIVERED',
          checkoutPurpose: diff > 0 ? 'BALANCE' : null,
        },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action:
            diff <= 0 ? AuditActions.PHOTO_JOB_SETTLED : AuditActions.PHOTO_JOB_SELECTION_SAVED,
          entityType: 'photo_job',
          entityId: job.id,
          details: {
            publicRef: job.publicRef,
            selectedCount: count,
            finalTotalMinor,
            balanceDiffMinor: diff,
          },
        },
        tx,
      );
    });

    return this.loadJobOrThrow(job.id);
  }

  async disputeJob(actor: Actor, ref: string, dto: DisputeJobDto): Promise<PhotoJobDto> {
    const job = await this.prisma.photoJob.findUnique({ where: { publicRef: ref } });
    if (!job) {
      throw notFound(`Photography job ${ref} not found.`);
    }
    if (job.touristId !== actor.id) {
      throw forbidden('Only the booking tourist can dispute this job.');
    }
    if (job.status !== 'DELIVERED') {
      throw conflict('Only delivered jobs can be disputed.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM photo_jobs WHERE id = ${job.id}::uuid FOR UPDATE`;
      const current = await tx.photoJob.findUniqueOrThrow({ where: { id: job.id } });
      if (current.status !== 'DELIVERED') throw conflict('Only delivered jobs can be disputed.');
      await tx.payment.updateMany({
        where: { photoJobId: job.id, type: 'CHARGE', status: 'PENDING' },
        data: { status: 'FAILED' },
      });
      await tx.photoJob.update({
        where: { id: job.id },
        data: {
          holdExpiresAt: null,
          status: 'DISPUTED',
          disputeReason: dto.reason.trim(),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PHOTO_JOB_DISPUTED,
          entityType: 'photo_job',
          entityId: job.id,
          details: { publicRef: job.publicRef, reason: dto.reason.trim() },
        },
        tx,
      );
    });

    return this.loadJobOrThrow(job.id);
  }

  async resolveDispute(actor: Actor, ref: string, dto: ResolveDisputeDto): Promise<PhotoJobDto> {
    const job = await this.prisma.photoJob.findUnique({ where: { publicRef: ref } });
    if (!job) {
      throw notFound(`Photography job ${ref} not found.`);
    }
    if (job.status !== 'DISPUTED') {
      throw conflict('Only disputed jobs can be resolved.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM photo_jobs WHERE id = ${job.id}::uuid FOR UPDATE`;
      const current = await tx.photoJob.findUniqueOrThrow({ where: { id: job.id } });
      if (current.status !== 'DISPUTED') throw conflict('Only disputed jobs can be resolved.');
      const diff = dto.finalTotalMinor - job.depositMinor;
      if (diff > 0) {
        await tx.photoJob.update({ where: { id: job.id }, data: { checkoutPurpose: 'BALANCE' } });
      } else if (diff < 0) {
        await this.payments.refund(tx, {
          target: { photoJobId: job.id },
          amountMinor: Math.abs(diff),
          currency: job.currency,
          reference: `${job.publicRef}-DISP-REF`,
        });
      }

      await tx.photoJob.update({
        where: { id: job.id },
        data: {
          finalTotalMinor: dto.finalTotalMinor,
          disputeResolution: dto.resolution.trim(),
          settledAt: diff <= 0 ? new Date() : null,
          selectedCount: job.selectedCount ?? job.includedCount,
          status: diff <= 0 ? 'SETTLED' : 'DELIVERED',
        },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PHOTO_JOB_DISPUTE_RESOLVED,
          entityType: 'photo_job',
          entityId: job.id,
          details: {
            publicRef: job.publicRef,
            finalTotalMinor: dto.finalTotalMinor,
            resolution: dto.resolution.trim(),
          },
        },
        tx,
      );
    });

    return this.loadJobOrThrow(job.id);
  }

  async reviewJob(actor: Actor, ref: string, dto: ReviewJobDto): Promise<PhotoJobDto> {
    const job = await this.prisma.photoJob.findUnique({
      where: { publicRef: ref },
      include: { photographer: true },
    });
    if (!job) {
      throw notFound(`Photography job ${ref} not found.`);
    }
    if (job.touristId !== actor.id) {
      throw forbidden('Only the booking tourist can review this job.');
    }
    if (job.status !== 'SETTLED') {
      throw conflict('You can review a shoot after it is settled.');
    }
    if (job.reviewedAt) {
      throw conflict('You have already reviewed this shoot.');
    }

    // One review system (WP-25): the shared service writes the review, mirrors it onto the
    // job and recalculates the provider and photographer ratings from published reviews.
    await this.reviews.create(actor, {
      bookingRef: job.publicRef,
      rating: dto.rating,
      body: dto.comment,
    });

    return this.loadJobOrThrow(job.id);
  }

  async sendMessage(actor: Actor, ref: string, dto: SendJobMessageDto): Promise<PhotoJobDto> {
    const job = await this.prisma.photoJob.findUnique({ where: { publicRef: ref } });
    if (!job) {
      throw notFound(`Photography job ${ref} not found.`);
    }
    await this.assertCanViewJob(actor, job.touristId, job.providerId);

    const body = dto.body.trim();
    if (!body) {
      throw validation('Message body cannot be empty.');
    }

    await this.prisma.jobMessage.create({
      data: {
        jobId: job.id,
        senderUserId: actor.id,
        body,
      },
    });

    return this.loadJobOrThrow(job.id);
  }

  /* ------------------------------------------------------------------------ */
  /* Timeouts & Auto-Settlement Sweep                                         */
  /* ------------------------------------------------------------------------ */

  async sweepTimeouts(): Promise<{ expiredRequests: number; autoSettledJobs: number }> {
    const expiredRequests = await this.expireStaleRequests();
    const autoSettledJobs = await this.autoSettleDeliveredJobs();
    return { expiredRequests, autoSettledJobs };
  }

  async expireStaleRequests(): Promise<number> {
    const cutoff = new Date(Date.now() - REQUEST_EXPIRE_GRACE_HOURS * 60 * 60 * 1000);
    const stale = await this.prisma.quoteRequest.findMany({
      where: { status: 'OPEN', bidsCloseAt: { lt: cutoff } },
      select: { id: true },
    });
    if (stale.length === 0) return 0;

    const ids = stale.map((s) => s.id);
    await this.prisma.$transaction(async (tx) => {
      await tx.bid.updateMany({
        where: { requestId: { in: ids }, status: { in: ['ACTIVE', 'COUNTERED'] } },
        data: { status: 'CLOSED' },
      });
      await tx.quoteRequest.updateMany({
        where: { id: { in: ids }, status: 'OPEN' },
        data: { status: 'EXPIRED' },
      });
    });
    return ids.length;
  }

  async autoSettleDeliveredJobs(): Promise<number> {
    const cutoff = new Date(Date.now() - AUTO_SETTLE_HOURS * 60 * 60 * 1000);
    const dueJobs = await this.prisma.photoJob.findMany({
      where: {
        status: 'DELIVERED',
        deliveredAt: { lt: cutoff },
        selectedCount: null,
        holdExpiresAt: null,
      },
    });
    if (dueJobs.length === 0) return 0;

    let settledCount = 0;
    for (const job of dueJobs) {
      const count = job.includedCount;
      const finalTotalMinor = computeFinalTotal(
        job.priceUnit,
        job.unitPriceMinor,
        job.includedCount,
        job.extraUnitPriceMinor,
        count,
      );

      await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.photoJob.updateMany({
          where: { id: job.id, status: 'DELIVERED', selectedCount: null, holdExpiresAt: null },
          data: {
            selectedCount: count,
            finalTotalMinor,
            settledAt: finalTotalMinor <= job.depositMinor ? new Date() : null,
            status: finalTotalMinor <= job.depositMinor ? 'SETTLED' : 'DELIVERED',
          },
        });
        if (claimed.count !== 1) return;

        const diff = finalTotalMinor - job.depositMinor;
        if (diff > 0) {
          await tx.photoJob.update({ where: { id: job.id }, data: { checkoutPurpose: 'BALANCE' } });
        } else if (diff < 0) {
          await this.payments.refund(tx, {
            target: { photoJobId: job.id },
            amountMinor: Math.abs(diff),
            currency: job.currency,
            reference: `${job.publicRef}-AUTO-REF`,
          });
        }

        await this.audit.record(
          {
            actorUserId: null,
            action: diff > 0 ? AuditActions.PHOTO_JOB_BALANCE_DUE : AuditActions.PHOTO_JOB_SETTLED,
            entityType: 'photo_job',
            entityId: job.id,
            details: {
              publicRef: job.publicRef,
              autoSettled: diff <= 0,
              balancePending: diff > 0,
              finalTotalMinor,
            },
          },
          tx,
        );
        settledCount += 1;
      });
    }

    return settledCount;
  }

  /* ------------------------------------------------------------------------ */
  /* Internal Scope Helpers                                                   */
  /* ------------------------------------------------------------------------ */

  private async loadJobOrThrow(id: string): Promise<PhotoJobDto> {
    const job = await this.prisma.photoJob.findUnique({
      where: { id },
      include: PHOTO_JOB_INCLUDE,
    });
    if (!job) {
      throw notFound('Photography job not found.');
    }
    return serializePhotoJob(job);
  }

  private async getActorProviderIds(actor: Actor): Promise<string[]> {
    const memberships = await this.prisma.providerMember.findMany({
      where: {
        userId: actor.id,
        provider: {
          status: 'APPROVED',
          serviceTypes: { some: { listingType: 'PHOTOGRAPHER', status: 'APPROVED' } },
        },
      },
      select: { providerId: true },
    });
    return memberships.map((m) => m.providerId);
  }

  private async getActorProviders(actor: Actor) {
    const memberships = await this.prisma.providerMember.findMany({
      where: {
        userId: actor.id,
        provider: {
          status: 'APPROVED',
          serviceTypes: { some: { listingType: 'PHOTOGRAPHER', status: 'APPROVED' } },
        },
      },
      include: { provider: true },
    });
    return memberships.map((m) => m.provider);
  }

  private async requireProviderPhotographer(actor: Actor, ownerOnly = false) {
    const providerIds = await this.getActorProviderIds(actor);
    const profile = await this.prisma.photographerProfile.findFirst({
      where:
        actor.role === 'ADMIN' && providerIds.length === 0
          ? {}
          : { providerId: { in: providerIds } },
      include: PHOTOGRAPHER_INCLUDE,
    });
    if (!profile) {
      throw forbidden('Your account is not linked to a photographer profile.');
    }
    if (ownerOnly)
      await this.scope.assertProvider(actor, profile.providerId, {
        serviceType: 'PHOTOGRAPHER',
        ownerOnly: 'Only the business owner can change photography profiles or quote prices.',
      });
    return profile;
  }

  private async requireProviderJob(actor: Actor, ref: string) {
    const job = await this.prisma.photoJob.findUnique({
      where: { publicRef: ref },
    });
    if (!job) {
      throw notFound(`Photography job ${ref} not found.`);
    }
    if (actor.role !== 'ADMIN') {
      const providerIds = await this.getActorProviderIds(actor);
      if (!providerIds.includes(job.providerId)) {
        throw notFound('Photography job not found.');
      }
    }
    return job;
  }

  private async assertCanViewJob(
    actor: Actor,
    touristId: string,
    providerId: string,
  ): Promise<void> {
    if (actor.role === 'ADMIN') return;
    if (actor.id === touristId) return;
    const providerIds = await this.getActorProviderIds(actor);
    if (providerIds.includes(providerId)) return;
    throw notFound('Photography job not found.');
  }
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  RideBidDto,
  RideJobDto,
  RideQuoteRequestDto,
  RideVehicleOfferDto,
  SharedTourRouteSummaryDto,
} from '@coastline/api-contracts';
import type { TourRoute } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PaymentsService, resolvePaymentMethod } from '../payments/payments.service';
import { mapTourRouteSummary } from '../tour-planner/tour-planner.service';
import type {
  AttachRideRouteDto,
  CompleteRideJobDto,
  CounterRideBidDto,
  CreateRideQuoteRequestDto,
  CreateRideVehicleOfferDto,
  PayRideDto,
  RespondRideCounterDto,
  RespondVehicleOfferDto,
  SubmitRideBidDto,
} from './dto/rides.dto';
import {
  RIDE_AUTO_SETTLE_HOURS,
  computeRideDepositMinor,
  computeRideEstimatedTotal,
  generateRidePublicRef,
} from './rides.pricing';

@Injectable()
export class RidesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
  ) {}

  private async resolveActorProviderId(actor: Actor): Promise<string> {
    const rideMember = await this.prisma.providerMember.findFirst({
      where: {
        userId: actor.id,
        provider: {
          status: 'APPROVED',
          serviceTypes: { some: { listingType: 'RIDE', status: 'APPROVED' } },
        },
      },
      select: { providerId: true },
    });
    if (rideMember) {
      return rideMember.providerId;
    }
    if (actor.role === 'ADMIN') {
      const rideProvider = await this.prisma.provider.findFirst({
        where: {
          status: 'APPROVED',
          serviceTypes: { some: { listingType: 'RIDE', status: 'APPROVED' } },
        },
        select: { id: true },
      });
      if (rideProvider) return rideProvider.id;
      const anyProvider = await this.prisma.provider.findFirst({
        where: { status: 'APPROVED' },
        select: { id: true },
      });
      if (anyProvider) return anyProvider.id;
    }
    throw new ForbiddenException(
      'Your provider account is not approved for RIDE operations.',
    );
  }

  private serializeBid(
    bid: {
      id: string;
      requestId: string;
      providerId: string;
      vehicleType: RideBidDto['vehicleType'];
      vehicleLabel: string;
      withDriver: boolean;
      priceUnit: RideBidDto['priceUnit'];
      unitPriceMinor: number;
      includedHours: number;
      extraHourPriceMinor: number;
      estimatedTotalMinor: number;
      message: string | null;
      status: RideBidDto['status'];
      revision: number;
      currency: string;
      createdAt: Date;
      provider: { name: string };
      counter: {
        id: string;
        proposedUnitPriceMinor: number;
        proposedTotalMinor: number;
        message: string | null;
        status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
      } | null;
    },
  ): RideBidDto {
    return {
      id: bid.id,
      requestId: bid.requestId,
      providerId: bid.providerId,
      providerName: bid.provider.name,
      vehicleType: bid.vehicleType,
      vehicleLabel: bid.vehicleLabel,
      withDriver: bid.withDriver,
      priceUnit: bid.priceUnit,
      unitPriceMinor: bid.unitPriceMinor,
      includedHours: bid.includedHours,
      extraHourPriceMinor: bid.extraHourPriceMinor,
      estimatedTotalMinor: bid.estimatedTotalMinor,
      message: bid.message,
      status: bid.status,
      revision: bid.revision,
      currency: bid.currency,
      counter: bid.counter
        ? {
            id: bid.counter.id,
            proposedUnitPriceMinor: bid.counter.proposedUnitPriceMinor,
            proposedTotalMinor: bid.counter.proposedTotalMinor,
            message: bid.counter.message,
            status: bid.counter.status,
          }
        : null,
      createdAt: bid.createdAt.toISOString(),
    };
  }

  private serializeRequest(
    req: {
      id: string;
      publicRef: string;
      destinationId: string;
      vehicleType: RideQuoteRequestDto['vehicleType'];
      withDriver: boolean;
      rideDate: string;
      timeWindow: string;
      pickupPoint: string;
      dropoffPoint: string;
      passengerCount: number;
      priceUnit: RideQuoteRequestDto['priceUnit'];
      estimatedHours: number;
      budgetMinor: number | null;
      currency: string;
      notes: string | null;
      bidsCloseAt: Date;
      status: RideQuoteRequestDto['status'];
      createdAt: Date;
      destination: { slug: string; name: string };
      tourRoute?: TourRoute | null;
      bids: Parameters<RidesService['serializeBid']>[0][];
    },
    viewerProviderId?: string,
  ): RideQuoteRequestDto {
    const visibleBids = viewerProviderId
      ? req.bids.filter((b) => b.providerId === viewerProviderId)
      : req.bids;
    return {
      id: req.id,
      publicRef: req.publicRef,
      destinationId: req.destinationId,
      destinationSlug: req.destination.slug,
      destinationName: req.destination.name,
      vehicleType: req.vehicleType,
      withDriver: req.withDriver,
      rideDate: req.rideDate,
      timeWindow: req.timeWindow,
      pickupPoint: req.pickupPoint,
      dropoffPoint: req.dropoffPoint,
      passengerCount: req.passengerCount,
      priceUnit: req.priceUnit,
      estimatedHours: req.estimatedHours,
      budgetMinor: req.budgetMinor,
      currency: req.currency,
      notes: req.notes,
      bidsCloseAt: req.bidsCloseAt.toISOString(),
      status: req.status,
      bids: visibleBids.map((b) => this.serializeBid(b)),
      tourRoute: req.tourRoute ? mapTourRouteSummary(req.tourRoute) : null,
      createdAt: req.createdAt.toISOString(),
    };
  }

  private serializeJob(job: {
    id: string;
    publicRef: string;
    touristId: string;
    providerId: string;
    requestId: string | null;
    bidId: string | null;
    vehicleType: RideJobDto['vehicleType'];
    vehicleLabel: string;
    withDriver: boolean;
    destinationName: string;
    pickupPoint: string;
    dropoffPoint: string;
    rideDate: string;
    timeWindow: string;
    passengerCount: number;
    priceUnit: RideJobDto['priceUnit'];
    unitPriceMinor: number;
    includedHours: number;
    extraHourPriceMinor: number;
    estimatedTotalMinor: number;
    depositMinor: number;
    depositPaidMinor: number;
    actualHours: number | null;
    finalTotalMinor: number | null;
    balanceMinor: number | null;
    balancePaidMinor: number;
    currency: string;
    status: RideJobDto['status'];
    startedAt: Date | null;
    completedAt: Date | null;
    settledAt: Date | null;
    createdAt: Date;
    provider: { name: string };
    tourRoute?: TourRoute | null;
  }): RideJobDto {
    return {
      id: job.id,
      publicRef: job.publicRef,
      touristId: job.touristId,
      providerId: job.providerId,
      providerName: job.provider.name,
      requestId: job.requestId,
      bidId: job.bidId,
      vehicleType: job.vehicleType,
      vehicleLabel: job.vehicleLabel,
      withDriver: job.withDriver,
      destinationName: job.destinationName,
      pickupPoint: job.pickupPoint,
      dropoffPoint: job.dropoffPoint,
      rideDate: job.rideDate,
      timeWindow: job.timeWindow,
      passengerCount: job.passengerCount,
      priceUnit: job.priceUnit,
      unitPriceMinor: job.unitPriceMinor,
      includedHours: job.includedHours,
      extraHourPriceMinor: job.extraHourPriceMinor,
      estimatedTotalMinor: job.estimatedTotalMinor,
      depositMinor: job.depositMinor,
      depositPaidMinor: job.depositPaidMinor,
      actualHours: job.actualHours,
      finalTotalMinor: job.finalTotalMinor,
      balanceMinor: job.balanceMinor,
      balancePaidMinor: job.balancePaidMinor,
      currency: job.currency,
      status: job.status,
      startedAt: job.startedAt?.toISOString() ?? null,
      completedAt: job.completedAt?.toISOString() ?? null,
      settledAt: job.settledAt?.toISOString() ?? null,
      tourRoute: job.tourRoute ? mapTourRouteSummary(job.tourRoute) : null,
      createdAt: job.createdAt.toISOString(),
    };
  }

  private serializeVehicleOffer(offer: {
    id: string;
    publicRef: string;
    touristId: string;
    providerId: string;
    packageSlug: string;
    packageTitle: string;
    vehicleType: RideVehicleOfferDto['vehicleType'];
    vehicleModel: string;
    withDriver: boolean;
    destinationSlug: string;
    listedFareMinor: number;
    offeredFareMinor: number;
    counterFareMinor: number | null;
    rideDate: string;
    pickupTime: string;
    pickupPoint: string;
    message: string | null;
    currency: string;
    status: RideVehicleOfferDto['status'];
    createdAt: Date;
    provider: { name: string };
  }): RideVehicleOfferDto {
    return {
      id: offer.id,
      publicRef: offer.publicRef,
      touristId: offer.touristId,
      providerId: offer.providerId,
      providerName: offer.provider.name,
      packageSlug: offer.packageSlug,
      packageTitle: offer.packageTitle,
      vehicleType: offer.vehicleType,
      vehicleModel: offer.vehicleModel,
      withDriver: offer.withDriver,
      destinationSlug: offer.destinationSlug,
      listedFareMinor: offer.listedFareMinor,
      offeredFareMinor: offer.offeredFareMinor,
      counterFareMinor: offer.counterFareMinor,
      rideDate: offer.rideDate,
      pickupTime: offer.pickupTime,
      pickupPoint: offer.pickupPoint,
      message: offer.message,
      currency: offer.currency,
      status: offer.status,
      createdAt: offer.createdAt.toISOString(),
    };
  }

  private readonly requestInclude = {
    destination: { select: { slug: true, name: true } },
    tourRoute: true,
    bids: {
      orderBy: { createdAt: 'asc' as const },
      include: {
        provider: { select: { name: true } },
        counter: true,
      },
    },
  };

  private readonly jobInclude = {
    provider: { select: { name: true } },
    tourRoute: true,
  };

  async createRequest(actor: Actor, dto: CreateRideQuoteRequestDto): Promise<RideQuoteRequestDto> {
    const dest = await this.prisma.destination.findUnique({
      where: { slug: dto.destinationSlug },
      select: { id: true },
    });
    if (!dest) {
      throw new NotFoundException(`Destination "${dto.destinationSlug}" not found.`);
    }

    if (dto.tourRouteId) {
      const route = await this.prisma.tourRoute.findUnique({
        where: { id: dto.tourRouteId },
        select: { id: true },
      });
      if (!route) {
        throw new NotFoundException(`Tour route "${dto.tourRouteId}" not found.`);
      }
    }

    const bidsCloseAt = new Date(Date.now() + 24 * 3600_000);
    const created = await this.prisma.rideQuoteRequest.create({
      data: {
        publicRef: generateRidePublicRef('RREQ'),
        touristId: actor.id,
        destinationId: dest.id,
        tourRouteId: dto.tourRouteId ?? null,
        vehicleType: dto.vehicleType,
        withDriver: dto.withDriver ?? true,
        rideDate: dto.rideDate,
        timeWindow: dto.timeWindow,
        pickupPoint: dto.pickupPoint.trim(),
        dropoffPoint: dto.dropoffPoint.trim(),
        passengerCount: dto.passengerCount,
        priceUnit: dto.priceUnit,
        estimatedHours: dto.estimatedHours ?? (dto.priceUnit === 'FULL_DAY' ? 10 : 4),
        budgetMinor: dto.budgetMinor ?? null,
        notes: dto.notes?.trim() ?? null,
        bidsCloseAt,
      },
      include: this.requestInclude,
    });

    return this.serializeRequest(created);
  }

  async listMyRequests(actor: Actor): Promise<RideQuoteRequestDto[]> {
    const rows = await this.prisma.rideQuoteRequest.findMany({
      where: { touristId: actor.id },
      orderBy: { createdAt: 'desc' },
      include: this.requestInclude,
    });
    return rows.map((r) => this.serializeRequest(r));
  }

  async cancelRequest(actor: Actor, ref: string): Promise<RideQuoteRequestDto> {
    const req = await this.prisma.rideQuoteRequest.findUnique({
      where: { publicRef: ref },
      include: this.requestInclude,
    });
    if (!req) throw new NotFoundException('Ride request not found.');
    if (req.touristId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Not allowed to cancel this request.');
    }
    if (req.status !== 'OPEN') {
      throw new ConflictException(`Cannot cancel request in status ${req.status}.`);
    }

    const updated = await this.prisma.rideQuoteRequest.update({
      where: { id: req.id },
      data: { status: 'CANCELLED' },
      include: this.requestInclude,
    });
    return this.serializeRequest(updated);
  }

  async sendCounterOffer(
    actor: Actor,
    bidId: string,
    dto: CounterRideBidDto,
  ): Promise<RideQuoteRequestDto> {
    const bid = await this.prisma.rideBid.findUnique({
      where: { id: bidId },
      include: { request: true, counter: true },
    });
    if (!bid) throw new NotFoundException('Bid not found.');
    if (bid.request.touristId !== actor.id) {
      throw new ForbiddenException('Only the request owner can counter-offer.');
    }
    if (bid.request.status !== 'OPEN' || bid.status !== 'ACTIVE') {
      throw new ConflictException('Bid is no longer active.');
    }
    if (bid.counter) {
      throw new ConflictException('Only one counter-offer round is allowed per bid.');
    }

    const proposedTotalMinor = computeRideEstimatedTotal(
      bid.priceUnit,
      dto.proposedUnitPriceMinor,
      bid.includedHours,
      bid.extraHourPriceMinor,
      bid.request.estimatedHours,
      bid.request.passengerCount,
    );

    await this.prisma.rideBidCounter.create({
      data: {
        bidId: bid.id,
        proposedUnitPriceMinor: dto.proposedUnitPriceMinor,
        proposedTotalMinor,
        message: dto.message?.trim() ?? null,
      },
    });

    const updated = await this.prisma.rideQuoteRequest.findUniqueOrThrow({
      where: { id: bid.requestId },
      include: this.requestInclude,
    });
    return this.serializeRequest(updated);
  }

  async acceptBid(actor: Actor, bidId: string, dto: PayRideDto): Promise<RideJobDto> {
    const bid = await this.prisma.rideBid.findUnique({
      where: { id: bidId },
      include: {
        request: { include: { destination: { select: { name: true } } } },
        provider: { select: { id: true, name: true } },
      },
    });
    if (!bid) throw new NotFoundException('Bid not found.');
    if (bid.request.touristId !== actor.id) {
      throw new ForbiddenException('Only the request owner can accept a bid.');
    }
    if (bid.request.status !== 'OPEN' || bid.status !== 'ACTIVE') {
      throw new ConflictException('This bid is no longer available to accept.');
    }

    const depositMinor = computeRideDepositMinor(bid.estimatedTotalMinor);
    const method = resolvePaymentMethod(dto.paymentMethod);
    const jobRef = generateRidePublicRef('RIDE');

    const createdJob = await this.prisma.$transaction(async (tx) => {
      const job = await tx.rideJob.create({
        data: {
          publicRef: jobRef,
          touristId: actor.id,
          providerId: bid.providerId,
          requestId: bid.requestId,
          bidId: bid.id,
          tourRouteId: bid.request.tourRouteId ?? null,
          vehicleType: bid.vehicleType,
          vehicleLabel: bid.vehicleLabel,
          withDriver: bid.withDriver,
          destinationName: bid.request.destination.name,
          pickupPoint: bid.request.pickupPoint,
          dropoffPoint: bid.request.dropoffPoint,
          rideDate: bid.request.rideDate,
          timeWindow: bid.request.timeWindow,
          passengerCount: bid.request.passengerCount,
          priceUnit: bid.priceUnit,
          unitPriceMinor: bid.unitPriceMinor,
          includedHours: bid.includedHours,
          extraHourPriceMinor: bid.extraHourPriceMinor,
          estimatedTotalMinor: bid.estimatedTotalMinor,
          depositMinor,
          depositPaidMinor: depositMinor,
          currency: bid.currency,
          status: 'CONFIRMED',
        },
      });

      const payment = await this.payments.charge(tx, {
        target: { rideJobId: job.id },
        amountMinor: depositMinor,
        currency: bid.currency,
        method,
        reference: `${jobRef}-DEP`,
      });

      const updatedJob = await tx.rideJob.update({
        where: { id: job.id },
        data: { depositPaymentId: payment.id },
        include: this.jobInclude,
      });

      await tx.rideQuoteRequest.update({
        where: { id: bid.requestId },
        data: { status: 'ACCEPTED' },
      });

      await tx.rideBid.update({
        where: { id: bid.id },
        data: { status: 'ACCEPTED' },
      });

      await tx.rideBid.updateMany({
        where: { requestId: bid.requestId, id: { not: bid.id }, status: 'ACTIVE' },
        data: { status: 'CLOSED' },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.bid.accepted',
          entityType: 'ride_job',
          entityId: job.id,
          details: { jobRef, bidId: bid.id, depositMinor, estimatedTotalMinor: bid.estimatedTotalMinor },
        },
        tx,
      );

      return updatedJob;
    });

    return this.serializeJob(createdJob);
  }

  async createVehicleOffer(
    actor: Actor,
    dto: CreateRideVehicleOfferDto,
  ): Promise<RideVehicleOfferDto> {
    let providerId = dto.providerId;
    if (!providerId) {
      const provider = await this.prisma.provider.findFirst({
        where: {
          status: 'APPROVED',
          serviceTypes: { some: { listingType: 'RIDE', status: 'APPROVED' } },
        },
        select: { id: true },
      });
      if (provider) {
        providerId = provider.id;
      } else {
        const fallback = await this.prisma.provider.findFirst({
          where: { status: 'APPROVED' },
          select: { id: true },
        });
        if (!fallback) throw new BadRequestException('No active provider available.');
        providerId = fallback.id;
      }
    }

    const created = await this.prisma.rideVehicleOffer.create({
      data: {
        publicRef: generateRidePublicRef('OFFR'),
        touristId: actor.id,
        providerId,
        packageSlug: dto.packageSlug,
        packageTitle: dto.packageTitle,
        vehicleType: dto.vehicleType,
        vehicleModel: dto.vehicleModel,
        withDriver: dto.withDriver ?? true,
        destinationSlug: dto.destinationSlug,
        listedFareMinor: dto.listedFareMinor,
        offeredFareMinor: dto.offeredFareMinor,
        rideDate: dto.rideDate,
        pickupTime: dto.pickupTime,
        pickupPoint: dto.pickupPoint.trim(),
        message: dto.message?.trim() ?? null,
      },
      include: { provider: { select: { name: true } } },
    });

    return this.serializeVehicleOffer(created);
  }

  async listMyVehicleOffers(actor: Actor): Promise<RideVehicleOfferDto[]> {
    const rows = await this.prisma.rideVehicleOffer.findMany({
      where: { touristId: actor.id },
      orderBy: { createdAt: 'desc' },
      include: { provider: { select: { name: true } } },
    });
    return rows.map((o) => this.serializeVehicleOffer(o));
  }

  async listMyJobs(actor: Actor): Promise<RideJobDto[]> {
    const rows = await this.prisma.rideJob.findMany({
      where: { touristId: actor.id },
      orderBy: { createdAt: 'desc' },
      include: this.jobInclude,
    });
    return rows.map((j) => this.serializeJob(j));
  }

  async attachRouteToJob(
    actor: Actor,
    ref: string,
    dto: AttachRideRouteDto,
  ): Promise<RideJobDto> {
    const job = await this.prisma.rideJob.findUnique({
      where: { publicRef: ref },
    });
    if (!job) throw new NotFoundException('Ride job not found.');
    if (job.touristId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Not allowed to attach a route to this ride job.');
    }
    if (job.status === 'SETTLED' || job.status === 'CANCELLED') {
      throw new BadRequestException(`Cannot attach a route to a ${job.status} ride job.`);
    }

    const route = await this.prisma.tourRoute.findUnique({
      where: { id: dto.tourRouteId },
      select: { id: true, shareCode: true },
    });
    if (!route) {
      throw new NotFoundException(`Tour route "${dto.tourRouteId}" not found.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.rideJob.update({
        where: { id: job.id },
        data: { tourRouteId: route.id },
        include: this.jobInclude,
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'RIDE_ROUTE_ATTACHED',
          entityType: 'RideJob',
          entityId: job.id,
          details: { tourRouteId: route.id, shareCode: route.shareCode },
        },
        tx,
      );
      return next;
    });

    return this.serializeJob(updated);
  }

  async settleJob(actor: Actor, ref: string, dto: PayRideDto): Promise<RideJobDto> {
    const job = await this.prisma.rideJob.findUnique({
      where: { publicRef: ref },
      include: { provider: { select: { name: true } } },
    });
    if (!job) throw new NotFoundException('Ride job not found.');
    if (job.touristId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Not allowed to settle this ride job.');
    }
    if (job.status !== 'COMPLETED') {
      throw new ConflictException(`Cannot settle ride job in status ${job.status}.`);
    }

    const balanceMinor = job.balanceMinor ?? 0;
    const method = resolvePaymentMethod(dto.paymentMethod);

    const settled = await this.prisma.$transaction(async (tx) => {
      let balancePaymentId = job.balancePaymentId;
      if (balanceMinor > 0) {
        const payment = await this.payments.charge(tx, {
          target: { rideJobId: job.id },
          amountMinor: balanceMinor,
          currency: job.currency,
          method,
          reference: `${job.publicRef}-BAL`,
        });
        balancePaymentId = payment.id;
      }

      const updated = await tx.rideJob.update({
        where: { id: job.id },
        data: {
          balancePaidMinor: balanceMinor,
          balancePaymentId,
          status: 'SETTLED',
          settledAt: new Date(),
        },
        include: { provider: { select: { name: true } } },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.job.settled',
          entityType: 'ride_job',
          entityId: job.id,
          details: { publicRef: job.publicRef, balanceMinor },
        },
        tx,
      );

      return updated;
    });

    return this.serializeJob(settled);
  }

  // -------------------------------------------------------------------------
  // Provider Workspace Operations
  // -------------------------------------------------------------------------

  async listProviderRequests(actor: Actor): Promise<RideQuoteRequestDto[]> {
    const providerId = await this.resolveActorProviderId(actor);
    const rows = await this.prisma.rideQuoteRequest.findMany({
      where: { status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      include: this.requestInclude,
    });
    // Sealed bids: provider only sees their own bid on each request.
    return rows.map((r) => this.serializeRequest(r, providerId));
  }

  async submitBid(
    actor: Actor,
    requestRef: string,
    dto: SubmitRideBidDto,
  ): Promise<RideBidDto> {
    const providerId = await this.resolveActorProviderId(actor);
    const req = await this.prisma.rideQuoteRequest.findUnique({
      where: { publicRef: requestRef },
    });
    if (!req) throw new NotFoundException('Ride request not found.');
    if (req.status !== 'OPEN') {
      throw new ConflictException('This request is no longer open for bidding.');
    }

    const existing = await this.prisma.rideBid.findFirst({
      where: { requestId: req.id, providerId, status: 'ACTIVE' },
    });
    if (existing) {
      throw new ConflictException('You already have an active sealed bid on this request.');
    }

    const includedHours = dto.includedHours ?? req.estimatedHours;
    const extraHourPriceMinor = dto.extraHourPriceMinor ?? 0;
    const estimatedTotalMinor = computeRideEstimatedTotal(
      dto.priceUnit,
      dto.unitPriceMinor,
      includedHours,
      extraHourPriceMinor,
      req.estimatedHours,
      req.passengerCount,
    );

    const created = await this.prisma.rideBid.create({
      data: {
        requestId: req.id,
        providerId,
        vehicleType: req.vehicleType,
        vehicleLabel: dto.vehicleLabel.trim(),
        withDriver: req.withDriver,
        priceUnit: dto.priceUnit,
        unitPriceMinor: dto.unitPriceMinor,
        includedHours,
        extraHourPriceMinor,
        estimatedTotalMinor,
        message: dto.message?.trim() ?? null,
      },
      include: {
        provider: { select: { name: true } },
        counter: true,
      },
    });

    return this.serializeBid(created);
  }

  async withdrawBid(actor: Actor, bidId: string): Promise<RideBidDto> {
    const providerId = await this.resolveActorProviderId(actor);
    const bid = await this.prisma.rideBid.findUnique({ where: { id: bidId } });
    if (!bid) throw new NotFoundException('Bid not found.');
    if (bid.providerId !== providerId && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Not allowed to withdraw another provider bid.');
    }
    if (bid.status !== 'ACTIVE') {
      throw new ConflictException('Only active bids can be withdrawn.');
    }

    const updated = await this.prisma.rideBid.update({
      where: { id: bid.id },
      data: { status: 'WITHDRAWN' },
      include: { provider: { select: { name: true } }, counter: true },
    });
    return this.serializeBid(updated);
  }

  async respondToCounter(
    actor: Actor,
    counterId: string,
    dto: RespondRideCounterDto,
  ): Promise<RideBidDto> {
    const providerId = await this.resolveActorProviderId(actor);
    const counter = await this.prisma.rideBidCounter.findUnique({
      where: { id: counterId },
      include: { bid: true },
    });
    if (!counter) throw new NotFoundException('Counter-offer not found.');
    if (counter.bid.providerId !== providerId && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Not allowed to respond to this counter-offer.');
    }
    if (counter.status !== 'PENDING') {
      throw new ConflictException('Counter-offer already resolved.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.rideBidCounter.update({
        where: { id: counter.id },
        data: { status: dto.decision },
      });
      if (dto.decision === 'ACCEPTED') {
        await tx.rideBid.update({
          where: { id: counter.bidId },
          data: {
            unitPriceMinor: counter.proposedUnitPriceMinor,
            estimatedTotalMinor: counter.proposedTotalMinor,
            revision: { increment: 1 },
          },
        });
      }
    });

    const updatedBid = await this.prisma.rideBid.findUniqueOrThrow({
      where: { id: counter.bidId },
      include: { provider: { select: { name: true } }, counter: true },
    });
    return this.serializeBid(updatedBid);
  }

  async listProviderVehicleOffers(actor: Actor): Promise<RideVehicleOfferDto[]> {
    const providerId = await this.resolveActorProviderId(actor);
    const rows = await this.prisma.rideVehicleOffer.findMany({
      where: { providerId },
      orderBy: { createdAt: 'desc' },
      include: { provider: { select: { name: true } } },
    });
    return rows.map((o) => this.serializeVehicleOffer(o));
  }

  async respondToVehicleOffer(
    actor: Actor,
    offerRef: string,
    dto: RespondVehicleOfferDto,
  ): Promise<RideVehicleOfferDto> {
    const providerId = await this.resolveActorProviderId(actor);
    const offer = await this.prisma.rideVehicleOffer.findUnique({
      where: { publicRef: offerRef },
    });
    if (!offer) throw new NotFoundException('Vehicle offer not found.');
    if (offer.providerId !== providerId && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Not allowed to respond to this offer.');
    }
    if (offer.status !== 'PENDING') {
      throw new ConflictException(`Offer already in status ${offer.status}.`);
    }
    if (dto.decision === 'COUNTERED' && !dto.counterFareMinor) {
      throw new BadRequestException('counterFareMinor is required when countering.');
    }

    const updated = await this.prisma.rideVehicleOffer.update({
      where: { id: offer.id },
      data: {
        status: dto.decision,
        counterFareMinor: dto.decision === 'COUNTERED' ? dto.counterFareMinor : null,
      },
      include: { provider: { select: { name: true } } },
    });
    return this.serializeVehicleOffer(updated);
  }

  async listProviderJobs(actor: Actor): Promise<RideJobDto[]> {
    const providerId = await this.resolveActorProviderId(actor);
    const rows = await this.prisma.rideJob.findMany({
      where: { providerId },
      orderBy: { createdAt: 'desc' },
      include: this.jobInclude,
    });
    return rows.map((j) => this.serializeJob(j));
  }

  async startJob(actor: Actor, ref: string): Promise<RideJobDto> {
    const providerId = await this.resolveActorProviderId(actor);
    const job = await this.prisma.rideJob.findUnique({ where: { publicRef: ref } });
    if (!job) throw new NotFoundException('Ride job not found.');
    if (job.providerId !== providerId && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Not allowed to start another provider ride.');
    }
    if (job.status !== 'CONFIRMED') {
      throw new ConflictException(`Cannot start ride in status ${job.status}.`);
    }

    const updated = await this.prisma.rideJob.update({
      where: { id: job.id },
      data: { status: 'IN_PROGRESS', startedAt: new Date() },
      include: { provider: { select: { name: true } } },
    });
    return this.serializeJob(updated);
  }

  async completeJob(
    actor: Actor,
    ref: string,
    dto: CompleteRideJobDto,
  ): Promise<RideJobDto> {
    const providerId = await this.resolveActorProviderId(actor);
    const job = await this.prisma.rideJob.findUnique({ where: { publicRef: ref } });
    if (!job) throw new NotFoundException('Ride job not found.');
    if (job.providerId !== providerId && actor.role !== 'ADMIN') {
      throw new ForbiddenException('Not allowed to complete another provider ride.');
    }
    if (job.status !== 'IN_PROGRESS' && job.status !== 'CONFIRMED') {
      throw new ConflictException(`Cannot complete ride in status ${job.status}.`);
    }

    const finalTotalMinor = computeRideEstimatedTotal(
      job.priceUnit,
      job.unitPriceMinor,
      job.includedHours,
      job.extraHourPriceMinor,
      dto.actualHours,
      job.passengerCount,
    );
    const balanceMinor = Math.max(0, finalTotalMinor - job.depositPaidMinor);
    const autoSettleAt = new Date(Date.now() + RIDE_AUTO_SETTLE_HOURS * 3600_000);

    const updated = await this.prisma.rideJob.update({
      where: { id: job.id },
      data: {
        actualHours: dto.actualHours,
        finalTotalMinor,
        balanceMinor,
        status: 'COMPLETED',
        completedAt: new Date(),
        autoSettleAt,
      },
      include: { provider: { select: { name: true } } },
    });
    return this.serializeJob(updated);
  }
}

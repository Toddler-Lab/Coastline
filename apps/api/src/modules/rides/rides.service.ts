import { RidePackagesService, type RidePackageSnapshot } from './ride-packages.service';
import { TicketService } from '../bookings/ticket.service';
import { serializePayment } from '../bookings/orders.serializer';
import type { Payment, Prisma } from '@coastline/db';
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
import { PaymentsService } from '../payments/payments.service';
import { mapTourRouteSummary } from '../tour-planner/tour-planner.service';
import type {
  AttachRideRouteDto,
  BookRidePackageDto,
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
    private readonly packages: RidePackagesService,
  ) {}

  private async resolveActorProviderId(actor: Actor, ownerOnly = false): Promise<string> {
    const rideMember = await this.prisma.providerMember.findFirst({
      where: {
        userId: actor.id,
        ...(ownerOnly ? { role: 'OWNER' as const } : {}),
        provider: {
          status: 'APPROVED',
          serviceTypes: { some: { listingType: 'RIDE', status: 'APPROVED' } },
        },
      },
      select: { providerId: true, role: true },
    });
    if (rideMember) {
      if (ownerOnly && rideMember.role === 'STAFF')
        throw new ForbiddenException(
          'Only the business owner can change ride prices or accept fare offers.',
        );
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
    }
    throw new ForbiddenException('Your provider account is not approved for RIDE operations.');
  }

  private serializeBid(bid: {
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
  }): RideBidDto {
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
    viewerProviderId?: string | string[],
  ): RideQuoteRequestDto {
    const visibleBids = viewerProviderId
      ? req.bids.filter((b) =>
          Array.isArray(viewerProviderId)
            ? viewerProviderId.includes(b.providerId)
            : b.providerId === viewerProviderId,
        )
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
      tourRoute:
        req.tourRoute && (!req.tourRoute.expiresAt || req.tourRoute.expiresAt > new Date())
          ? mapTourRouteSummary(req.tourRoute)
          : null,
      createdAt: req.createdAt.toISOString(),
    };
  }

  private serializeJob(job: {
    payments?: Payment[];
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
      payments: job.payments?.map(serializePayment) ?? [],
      ticket: new TicketService().ticketFor(
        job.publicRef,
        ['PENDING_DEPOSIT', 'CANCELLED', 'DISPUTED'].includes(job.status)
          ? job.status
          : 'CONFIRMED',
      ),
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
      tourRoute:
        job.tourRoute && (!job.tourRoute.expiresAt || job.tourRoute.expiresAt > new Date())
          ? mapTourRouteSummary(job.tourRoute)
          : null,
      createdAt: job.createdAt.toISOString(),
    };
  }

  private serializeVehicleOffer(offer: {
    job?: { publicRef: string } | null;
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
      jobRef: offer.job?.publicRef ?? null,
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
    payments: true,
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
      const route = await this.prisma.tourRoute.findFirst({
        where: {
          id: dto.tourRouteId,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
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
    if (req.status !== 'OPEN' || req.bidsCloseAt <= new Date()) {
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
    if (
      bid.request.status !== 'OPEN' ||
      bid.request.bidsCloseAt <= new Date() ||
      bid.status !== 'ACTIVE'
    ) {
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
    if (
      bid.request.status !== 'OPEN' ||
      bid.request.bidsCloseAt <= new Date() ||
      bid.status !== 'ACTIVE'
    ) {
      throw new ConflictException('This bid is no longer available to accept.');
    }

    const requestId = bid.requestId,
      acceptedBidId = bid.id;
    const jobRef = generateRidePublicRef('RIDE');

    const createdJob = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ride_quote_requests WHERE id=${requestId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM ride_bids WHERE id=${acceptedBidId}::uuid FOR UPDATE`;
      const bid = await tx.rideBid.findUniqueOrThrow({
        where: { id: acceptedBidId },
        include: { request: { include: { destination: { select: { name: true } } } } },
      });
      if (
        bid.status !== 'ACTIVE' ||
        bid.request.status !== 'OPEN' ||
        bid.request.bidsCloseAt <= new Date()
      )
        throw new ConflictException('This bid is no longer available.');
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
          depositMinor: computeRideDepositMinor(bid.estimatedTotalMinor),
          depositPaidMinor: 0,
          checkoutPurpose: 'DEPOSIT',
          holdExpiresAt: new Date(Date.now() + 10 * 60_000),
          currency: bid.currency,
          status: 'PENDING_DEPOSIT',
        },
      });

      const updatedJob = await tx.rideJob.findUniqueOrThrow({
        where: { id: job.id },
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
          details: {
            jobRef,
            bidId: bid.id,
            depositMinor: computeRideDepositMinor(bid.estimatedTotalMinor),
            estimatedTotalMinor: bid.estimatedTotalMinor,
          },
        },
        tx,
      );

      return updatedJob;
    });

    return this.serializeJob(createdJob);
  }

  async listPackages(destination?: string) {
    return this.packages.list(destination);
  }

  private async assertRideProvider(
    actor: Actor,
    providerId: string,
    ownerOnly = false,
  ): Promise<void> {
    const provider = await this.prisma.provider.findFirst({
      where: {
        id: providerId,
        status: 'APPROVED',
        serviceTypes: { some: { listingType: 'RIDE', status: 'APPROVED' } },
      },
      select: { id: true },
    });
    if (!provider) throw new NotFoundException('Ride provider not found.');
    if (actor.role === 'ADMIN') return;
    const member = await this.prisma.providerMember.findUnique({
      where: { providerId_userId: { providerId, userId: actor.id } },
    });
    if (!member) throw new NotFoundException('Record not found.');
    if (ownerOnly && member.role !== 'OWNER')
      throw new ForbiddenException('Only the provider owner can accept fares.');
  }

  private readonly offerInclude = {
    provider: { select: { name: true } },
    job: { select: { publicRef: true } },
  };

  private async createPackageJob(
    tx: Prisma.TransactionClient,
    touristId: string,
    s: RidePackageSnapshot,
    input: BookRidePackageDto,
    agreedFareMinor?: number,
  ) {
    const total = agreedFareMinor ?? s.listedTotalMinor;
    const destination = await tx.destination.findUniqueOrThrow({
      where: { slug: s.destinationSlug },
      select: { id: true },
    });
    const request = await tx.rideQuoteRequest.create({
      data: {
        publicRef: generateRidePublicRef('RREQ'),
        touristId,
        destinationId: destination.id,
        vehicleType: s.vehicleType,
        withDriver: s.selectedWithDriver,
        rideDate: input.rideDate,
        timeWindow: input.pickupTime,
        pickupPoint: input.pickupPoint.trim(),
        dropoffPoint: s.routeDestination,
        passengerCount: s.passengerCount,
        priceUnit: s.priceUnit,
        estimatedHours: s.estimatedHours,
        budgetMinor: total,
        currency: s.currency,
        status: 'ACCEPTED',
        bidsCloseAt: new Date(),
      },
    });
    return tx.rideJob.create({
      data: {
        publicRef: generateRidePublicRef('RIDE'),
        policySnapshot: (s.cancellationPolicy ?? {}) as Prisma.InputJsonValue,
        touristId,
        providerId: s.providerId,
        requestId: request.id,
        vehicleType: s.vehicleType,
        vehicleLabel: s.vehicleModel,
        withDriver: s.selectedWithDriver,
        destinationName: s.destinationName,
        pickupPoint: input.pickupPoint.trim(),
        dropoffPoint: s.routeDestination,
        rideDate: input.rideDate,
        timeWindow: input.pickupTime,
        passengerCount: s.passengerCount,
        priceUnit: s.priceUnit,
        unitPriceMinor: s.fareMinor,
        includedHours:
          agreedFareMinor === undefined
            ? s.includedHours
            : Math.max(s.includedHours, s.estimatedHours),
        extraHourPriceMinor: s.extraHourRateMinor,
        estimatedTotalMinor: total,
        depositMinor: computeRideDepositMinor(total),
        depositPaidMinor: 0,
        currency: s.currency,
        status: 'PENDING_DEPOSIT',
        checkoutPurpose: 'DEPOSIT',
        holdExpiresAt: new Date(Date.now() + 10 * 60000),
      },
      include: this.jobInclude,
    });
  }

  async bookPackage(actor: Actor, slug: string, input: BookRidePackageDto): Promise<RideJobDto> {
    const snapshot = await this.packages.snapshot(slug, input);
    const job = await this.prisma.$transaction(async (tx) => {
      const job = await this.createPackageJob(tx, actor.id, snapshot, input);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.package.held',
          entityType: 'RideJob',
          entityId: job.id,
          details: { packageSlug: slug, totalMinor: snapshot.listedTotalMinor },
        },
        tx,
      );
      return job;
    });
    return this.serializeJob(job);
  }

  async createVehicleOffer(
    actor: Actor,
    dto: CreateRideVehicleOfferDto,
  ): Promise<RideVehicleOfferDto> {
    const snapshot = await this.packages.snapshot(dto.packageSlug, dto);
    const created = await this.prisma.$transaction(async (tx) => {
      const offer = await tx.rideVehicleOffer.create({
        data: {
          publicRef: generateRidePublicRef('OFFR'),
          touristId: actor.id,
          providerId: snapshot.providerId,
          packageSlug: snapshot.slug,
          packageTitle: snapshot.title,
          vehicleType: snapshot.vehicleType,
          vehicleModel: snapshot.vehicleModel,
          withDriver: snapshot.selectedWithDriver,
          destinationSlug: snapshot.destinationSlug,
          listedFareMinor: snapshot.listedTotalMinor,
          offeredFareMinor: dto.offeredFareMinor,
          rideDate: dto.rideDate,
          pickupTime: dto.pickupTime,
          pickupPoint: dto.pickupPoint.trim(),
          message: dto.message?.trim() ?? null,
          currency: snapshot.currency,
          packageSnapshot: snapshot as unknown as Prisma.InputJsonValue,
        },
        include: this.offerInclude,
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.offer.created',
          entityType: 'RideVehicleOffer',
          entityId: offer.id,
        },
        tx,
      );
      return offer;
    });
    return this.serializeVehicleOffer(created);
  }

  async acceptVehicleCounter(actor: Actor, ref: string): Promise<RideJobDto> {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ride_vehicle_offers WHERE public_ref=${ref} FOR UPDATE`;
      const offer = await tx.rideVehicleOffer.findUnique({ where: { publicRef: ref } });
      if (!offer || offer.touristId !== actor.id)
        throw new NotFoundException('Vehicle offer not found.');
      if (offer.status === 'ACCEPTED' && offer.jobId)
        return tx.rideJob.findUniqueOrThrow({
          where: { id: offer.jobId },
          include: this.jobInclude,
        });
      if (
        offer.status !== 'COUNTERED' ||
        !offer.counterFareMinor ||
        !offer.packageSnapshot ||
        offer.createdAt.getTime() + 86400000 <= Date.now()
      )
        throw new ConflictException('The counter-offer is no longer available.');
      const snapshot = offer.packageSnapshot as unknown as RidePackageSnapshot;
      const current = await this.packages.get(offer.packageSlug);
      if (current.providerId !== offer.providerId)
        throw new ConflictException('Package provider changed. Please request a new offer.');
      const job = await this.createPackageJob(
        tx,
        actor.id,
        snapshot,
        { rideDate: offer.rideDate, pickupTime: offer.pickupTime, pickupPoint: offer.pickupPoint },
        offer.counterFareMinor,
      );
      await tx.rideVehicleOffer.update({
        where: { id: offer.id },
        data: { status: 'ACCEPTED', jobId: job.id },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.offer.counter_accepted',
          entityType: 'RideVehicleOffer',
          entityId: offer.id,
          details: { jobId: job.id },
        },
        tx,
      );
      return job;
    });
    return this.serializeJob(result);
  }

  async listMyVehicleOffers(actor: Actor): Promise<RideVehicleOfferDto[]> {
    const rows = await this.prisma.rideVehicleOffer.findMany({
      where: { touristId: actor.id },
      orderBy: { createdAt: 'desc' },
      include: this.offerInclude,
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

  async attachRouteToJob(actor: Actor, ref: string, dto: AttachRideRouteDto): Promise<RideJobDto> {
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

    const route = await this.prisma.tourRoute.findFirst({
      where: {
        id: dto.tourRouteId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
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

    return this.serializeJob(job);
  }

  // -------------------------------------------------------------------------
  // Provider Workspace Operations
  // -------------------------------------------------------------------------

  async listProviderRequests(actor: Actor): Promise<RideQuoteRequestDto[]> {
    const providerIds = await this.actorRideProviderIds(actor);
    if (!providerIds.length && actor.role !== 'ADMIN')
      throw new ForbiddenException('Approved RIDE provider access required.');
    const rows = await this.prisma.rideQuoteRequest.findMany({
      where: { status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      include: this.requestInclude,
    });
    // Sealed bids: provider only sees their own bid on each request.
    return rows.map((r) =>
      this.serializeRequest(r, actor.role === 'ADMIN' ? undefined : providerIds),
    );
  }

  async submitBid(actor: Actor, requestRef: string, dto: SubmitRideBidDto): Promise<RideBidDto> {
    const providerId = await this.resolveActorProviderId(actor, true);
    const req = await this.prisma.rideQuoteRequest.findUnique({
      where: { publicRef: requestRef },
    });
    if (!req) throw new NotFoundException('Ride request not found.');
    if (req.status !== 'OPEN' || req.bidsCloseAt <= new Date()) {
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

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ride_quote_requests WHERE id=${req.id}::uuid FOR UPDATE`;
      const current = await tx.rideQuoteRequest.findUniqueOrThrow({ where: { id: req.id } });
      if (current.status !== 'OPEN' || current.bidsCloseAt <= new Date())
        throw new ConflictException('Request closed for bidding.');
      if (
        await tx.rideBid.findFirst({ where: { requestId: req.id, providerId, status: 'ACTIVE' } })
      )
        throw new ConflictException('An active bid already exists.');
      const created = await tx.rideBid.create({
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

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.bid.submitted',
          entityType: 'RideBid',
          entityId: created.id,
        },
        tx,
      );
      return created;
    });
    return this.serializeBid(created);
  }

  async withdrawBid(actor: Actor, bidId: string): Promise<RideBidDto> {
    const initial = await this.prisma.rideBid.findUnique({ where: { id: bidId } });
    if (!initial) throw new NotFoundException('Bid not found.');
    await this.assertRideProvider(actor, initial.providerId, true);
    const bid = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ride_quote_requests WHERE id=${initial.requestId}::uuid FOR UPDATE`;
      const changed = await tx.rideBid.updateMany({
        where: { id: bidId, status: 'ACTIVE' },
        data: { status: 'WITHDRAWN' },
      });
      if (!changed.count) throw new ConflictException('Only active bids can be withdrawn.');
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.bid.withdrawn',
          entityType: 'RideBid',
          entityId: bidId,
        },
        tx,
      );
      return tx.rideBid.findUniqueOrThrow({
        where: { id: bidId },
        include: { provider: { select: { name: true } }, counter: true },
      });
    });
    return this.serializeBid(bid);
  }

  async respondToCounter(
    actor: Actor,
    counterId: string,
    dto: RespondRideCounterDto,
  ): Promise<RideBidDto> {
    const initial = await this.prisma.rideBidCounter.findUnique({
      where: { id: counterId },
      include: { bid: true },
    });
    if (!initial) throw new NotFoundException('Counter-offer not found.');
    await this.assertRideProvider(actor, initial.bid.providerId, true);
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ride_quote_requests WHERE id=${initial.bid.requestId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM ride_bids WHERE id=${initial.bidId}::uuid FOR UPDATE`;
      const counter = await tx.rideBidCounter.findUniqueOrThrow({
        where: { id: counterId },
        include: { bid: { include: { request: true } } },
      });
      if (
        counter.status !== 'PENDING' ||
        counter.bid.status !== 'ACTIVE' ||
        counter.bid.request.status !== 'OPEN' ||
        counter.bid.request.bidsCloseAt <= new Date()
      )
        throw new ConflictException('Counter-offer is no longer available.');
      await tx.rideBidCounter.update({ where: { id: counter.id }, data: { status: dto.decision } });
      const bid = await tx.rideBid.update({
        where: { id: counter.bidId },
        data:
          dto.decision === 'ACCEPTED'
            ? {
                unitPriceMinor: counter.proposedUnitPriceMinor,
                estimatedTotalMinor: counter.proposedTotalMinor,
                revision: { increment: 1 },
              }
            : {},
        include: { provider: { select: { name: true } }, counter: true },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: `ride.bid.counter_${dto.decision.toLowerCase()}`,
          entityType: 'RideBid',
          entityId: bid.id,
        },
        tx,
      );
      return bid;
    });
    return this.serializeBid(result);
  }

  private async actorRideProviderIds(actor: Actor): Promise<string[]> {
    const rows = await this.prisma.provider.findMany({
      where: {
        status: 'APPROVED',
        serviceTypes: { some: { listingType: 'RIDE', status: 'APPROVED' } },
        ...(actor.role === 'ADMIN' ? {} : { members: { some: { userId: actor.id } } }),
      },
      select: { id: true },
    });
    return rows.map((p) => p.id);
  }
  async listProviderVehicleOffers(actor: Actor): Promise<RideVehicleOfferDto[]> {
    const providerIds = await this.actorRideProviderIds(actor);
    const rows = await this.prisma.rideVehicleOffer.findMany({
      where: { providerId: { in: providerIds } },
      orderBy: { createdAt: 'desc' },
      include: this.offerInclude,
    });
    return rows.map((o) => this.serializeVehicleOffer(o));
  }

  async respondToVehicleOffer(
    actor: Actor,
    offerRef: string,
    dto: RespondVehicleOfferDto,
  ): Promise<RideVehicleOfferDto> {
    const initial = await this.prisma.rideVehicleOffer.findUnique({
      where: { publicRef: offerRef },
    });
    if (!initial) throw new NotFoundException('Vehicle offer not found.');
    await this.assertRideProvider(actor, initial.providerId, true);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ride_vehicle_offers WHERE id=${initial.id}::uuid FOR UPDATE`;
      const offer = await tx.rideVehicleOffer.findUniqueOrThrow({ where: { id: initial.id } });
      if (dto.decision === 'ACCEPTED' && offer.status === 'ACCEPTED' && offer.jobId)
        return tx.rideVehicleOffer.findUniqueOrThrow({
          where: { id: offer.id },
          include: this.offerInclude,
        });
      if (
        offer.status !== 'PENDING' ||
        !offer.packageSnapshot ||
        offer.createdAt.getTime() + 86400000 <= Date.now()
      )
        throw new ConflictException('The fare offer is no longer available.');
      if (dto.decision === 'COUNTERED' && !dto.counterFareMinor)
        throw new BadRequestException('counterFareMinor is required when countering.');
      let jobId: string | null = null;
      if (dto.decision === 'ACCEPTED') {
        const current = await this.packages.get(offer.packageSlug);
        if (current.providerId !== offer.providerId)
          throw new ConflictException('Package provider changed.');
        const job = await this.createPackageJob(
          tx,
          offer.touristId,
          offer.packageSnapshot as unknown as RidePackageSnapshot,
          {
            rideDate: offer.rideDate,
            pickupTime: offer.pickupTime,
            pickupPoint: offer.pickupPoint,
          },
          offer.offeredFareMinor,
        );
        jobId = job.id;
      }
      const row = await tx.rideVehicleOffer.update({
        where: { id: offer.id },
        data: {
          status: dto.decision,
          counterFareMinor: dto.decision === 'COUNTERED' ? dto.counterFareMinor : null,
          jobId,
        },
        include: this.offerInclude,
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: `ride.offer.${dto.decision.toLowerCase()}`,
          entityType: 'RideVehicleOffer',
          entityId: offer.id,
          details: { jobId },
        },
        tx,
      );
      return row;
    });
    return this.serializeVehicleOffer(updated);
  }

  async listProviderJobs(actor: Actor): Promise<RideJobDto[]> {
    const providerIds = await this.actorRideProviderIds(actor);
    const rows = await this.prisma.rideJob.findMany({
      where: { providerId: { in: providerIds } },
      orderBy: { createdAt: 'desc' },
      include: this.jobInclude,
    });
    return rows.map((j) => this.serializeJob(j));
  }

  async startJob(actor: Actor, ref: string): Promise<RideJobDto> {
    const job = await this.prisma.rideJob.findUnique({ where: { publicRef: ref } });
    if (!job) throw new NotFoundException('Ride job not found.');
    await this.assertRideProvider(actor, job.providerId);
    if (job.status !== 'CONFIRMED') {
      throw new ConflictException(`Cannot start ride in status ${job.status}.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ride_jobs WHERE id=${job.id}::uuid FOR UPDATE`;
      const current = await tx.rideJob.findUniqueOrThrow({ where: { id: job.id } });
      if (!['CONFIRMED'].includes(current.status))
        throw new ConflictException('Ride state changed.');
      const updated = await tx.rideJob.update({
        where: { id: job.id },
        data: { status: 'IN_PROGRESS', startedAt: new Date() },
        include: { provider: { select: { name: true } } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.job.started',
          entityType: 'RideJob',
          entityId: job.id,
        },
        tx,
      );
      return updated;
    });
    return this.serializeJob(updated);
  }

  async completeJob(actor: Actor, ref: string, dto: CompleteRideJobDto): Promise<RideJobDto> {
    const job = await this.prisma.rideJob.findUnique({
      where: { publicRef: ref },
      include: { vehicleOffer: true },
    });
    if (!job) throw new NotFoundException('Ride job not found.');
    await this.assertRideProvider(actor, job.providerId);
    if (job.status !== 'IN_PROGRESS' && job.status !== 'CONFIRMED') {
      throw new ConflictException(`Cannot complete ride in status ${job.status}.`);
    }

    let finalTotalMinor = computeRideEstimatedTotal(
      job.priceUnit,
      job.unitPriceMinor,
      job.includedHours,
      job.extraHourPriceMinor,
      dto.actualHours,
      job.passengerCount,
    );
    if (job.vehicleOffer?.packageSnapshot) {
      const agreed = job.vehicleOffer.counterFareMinor ?? job.vehicleOffer.offeredFareMinor;
      finalTotalMinor =
        agreed +
        (job.priceUnit === 'PER_SEAT'
          ? 0
          : Math.max(0, dto.actualHours - job.includedHours) * job.extraHourPriceMinor);
    }
    const balanceMinor = Math.max(0, finalTotalMinor - job.depositPaidMinor);
    const autoSettleAt = new Date(Date.now() + RIDE_AUTO_SETTLE_HOURS * 3600_000);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ride_jobs WHERE id=${job.id}::uuid FOR UPDATE`;
      const current = await tx.rideJob.findUniqueOrThrow({ where: { id: job.id } });
      if (!['CONFIRMED', 'IN_PROGRESS'].includes(current.status))
        throw new ConflictException('Ride state changed.');
      const updated = await tx.rideJob.update({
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
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'ride.job.completed',
          entityType: 'RideJob',
          entityId: job.id,
        },
        tx,
      );
      return updated;
    });
    return this.serializeJob(updated);
  }
  async sweepTimeouts(now = new Date()): Promise<{
    expiredRequests: number;
    expiredOffers: number;
    settledJobs: number;
    balanceDueJobs: number;
  }> {
    const counts = { expiredRequests: 0, expiredOffers: 0, settledJobs: 0, balanceDueJobs: 0 };
    const requests = await this.prisma.rideQuoteRequest.findMany({
      where: { status: 'OPEN', bidsCloseAt: { lte: now } },
      select: { id: true },
      take: 200,
    });
    for (const row of requests)
      await this.prisma.$transaction(async (tx) => {
        const changed = await tx.rideQuoteRequest.updateMany({
          where: { id: row.id, status: 'OPEN', bidsCloseAt: { lte: now } },
          data: { status: 'EXPIRED' },
        });
        if (!changed.count) return;
        await tx.rideBid.updateMany({
          where: { requestId: row.id, status: { in: ['ACTIVE', 'COUNTERED'] } },
          data: { status: 'CLOSED' },
        });
        await tx.rideBidCounter.updateMany({
          where: { bid: { requestId: row.id }, status: 'PENDING' },
          data: { status: 'DECLINED' },
        });
        await this.audit.record(
          {
            actorUserId: null,
            action: 'ride.request.expired',
            entityType: 'RideQuoteRequest',
            entityId: row.id,
          },
          tx,
        );
        counts.expiredRequests++;
      });
    const offers = await this.prisma.rideVehicleOffer.findMany({
      where: {
        status: { in: ['PENDING', 'COUNTERED'] },
        createdAt: { lte: new Date(now.getTime() - 86400000) },
      },
      select: { id: true },
      take: 200,
    });
    for (const row of offers)
      await this.prisma.$transaction(async (tx) => {
        const changed = await tx.rideVehicleOffer.updateMany({
          where: { id: row.id, status: { in: ['PENDING', 'COUNTERED'] } },
          data: { status: 'DECLINED' },
        });
        if (!changed.count) return;
        await this.audit.record(
          {
            actorUserId: null,
            action: 'ride.offer.expired',
            entityType: 'RideVehicleOffer',
            entityId: row.id,
          },
          tx,
        );
        counts.expiredOffers++;
      });
    const jobs = await this.prisma.rideJob.findMany({
      where: { status: 'COMPLETED', autoSettleAt: { lte: now } },
      select: { id: true },
      take: 200,
    });
    for (const row of jobs)
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM ride_jobs WHERE id=${row.id}::uuid FOR UPDATE`;
        const job = await tx.rideJob.findUniqueOrThrow({ where: { id: row.id } });
        if (
          job.status !== 'COMPLETED' ||
          !job.autoSettleAt ||
          job.autoSettleAt > now ||
          job.finalTotalMinor === null
        )
          return;
        const balance = job.finalTotalMinor - job.depositPaidMinor - job.balancePaidMinor;
        if (balance > 0) {
          await tx.rideJob.update({
            where: { id: job.id },
            data: { checkoutPurpose: 'BALANCE', autoSettleAt: null },
          });
          await tx.notification.create({
            data: {
              userId: job.touristId,
              kind: 'BOOKING',
              title: 'Ride balance ready for checkout',
              body: 'Approve the remaining balance through the SANDBOX checkout. No automatic charge was made.',
              link: `/trips/${job.publicRef}`,
            },
          });
          counts.balanceDueJobs++;
        } else {
          await tx.payment.updateMany({
            where: { rideJobId: job.id, type: 'CHARGE', status: 'PENDING' },
            data: { status: 'FAILED' },
          });
          if (balance < 0)
            await this.payments.refund(tx, {
              target: { rideJobId: job.id },
              amountMinor: -balance,
              currency: job.currency,
              reference: `${job.publicRef}-AUTO-REFUND`,
            });
          await tx.rideJob.update({
            where: { id: job.id },
            data: {
              status: 'SETTLED',
              settledAt: now,
              autoSettleAt: null,
              checkoutPurpose: null,
              holdExpiresAt: null,
            },
          });
          counts.settledJobs++;
        }
        await this.audit.record(
          {
            actorUserId: null,
            action: balance > 0 ? 'ride.job.balance_due' : 'ride.job.auto_settled',
            entityType: 'RideJob',
            entityId: job.id,
            details: { finalTotalMinor: job.finalTotalMinor, balanceMinor: balance },
          },
          tx,
        );
      });
    return counts;
  }
}

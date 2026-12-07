import { TicketService } from '../bookings/ticket.service';
import type {
  BidCounterDto,
  BidDto,
  JobMessageDto,
  JobPaymentDto,
  JobPreviewDto,
  PhotographerDetailDto,
  PhotographerPackageDto,
  PhotographerSummaryDto,
  PhotoJobDto,
  QuoteRequestDto,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import { computeEstimatedTotal } from './photographers.pricing';

export type PhotographerWithRelations = Prisma.PhotographerProfileGetPayload<{
  include: {
    provider: { include: { destination: true } };
    spot: true;
    packages: true;
  };
}>;

export type BidWithRelations = Prisma.BidGetPayload<{
  include: {
    provider: { include: { photographerProfile: true } };
    counter: true;
  };
}>;

export type QuoteRequestWithRelations = Prisma.QuoteRequestGetPayload<{
  include: {
    destination: true;
    spot: true;
    bids: {
      include: {
        provider: { include: { photographerProfile: true } };
        counter: true;
      };
    };
  };
}>;

export type PhotoJobWithRelations = Prisma.PhotoJobGetPayload<{
  include: {
    tourist: true;
    provider: { include: { destination: true } };
    photographer: { include: { spot: true } };
    package: true;
    request: true;
    previews: true;
    messages: { include: { sender: true } };
    payments: true;
  };
}>;

export function serializePackage(
  pkg: PhotographerWithRelations['packages'][number],
): PhotographerPackageDto {
  return {
    id: pkg.id,
    code: pkg.code,
    name: pkg.name,
    priceUnit: pkg.priceUnit,
    unitPriceMinor: pkg.unitPriceMinor,
    includedCount: pkg.includedCount,
    extraUnitPriceMinor: pkg.extraUnitPriceMinor,
    durationMinutes: pkg.durationMinutes,
    deliveryHours: pkg.deliveryHours,
    format: pkg.format,
    currency: pkg.currency,
  };
}

export function serializePhotographerSummary(
  profile: PhotographerWithRelations,
): PhotographerSummaryDto {
  const activePackages = profile.packages
    .filter((p) => p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const startingPriceMinor = activePackages.reduce((min, p) => {
    const est = computeEstimatedTotal(
      p.priceUnit,
      p.unitPriceMinor,
      p.includedCount,
      p.extraUnitPriceMinor,
      p.includedCount,
    );
    return min === 0 ? est : Math.min(min, est);
  }, 0);

  return {
    id: profile.id,
    publicId: profile.publicId,
    providerId: profile.providerId,
    name: profile.provider.name,
    destinationSlug: profile.provider.destination.slug,
    destinationName: profile.provider.destination.name,
    spotSlug: profile.spot?.slug ?? null,
    spotName: profile.spot?.name ?? null,
    specialty: profile.specialty,
    bio: profile.bio,
    languages: profile.languages,
    styles: profile.styles,
    bookingMode: profile.bookingMode,
    responseMinutes: profile.responseMinutes,
    rating: profile.rating,
    reviewCount: profile.reviewCount,
    coverImage: profile.coverImage,
    secondaryImage: profile.secondaryImage,
    startingPriceMinor,
    currency: activePackages[0]?.currency ?? 'BDT',
  };
}

export function serializePhotographerDetail(
  profile: PhotographerWithRelations,
): PhotographerDetailDto {
  const summary = serializePhotographerSummary(profile);
  const activePackages = profile.packages
    .filter((p) => p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(serializePackage);

  return {
    ...summary,
    portfolioKeys: profile.portfolioKeys,
    packages: activePackages,
  };
}

export function serializeCounter(counter: BidWithRelations['counter']): BidCounterDto | null {
  if (!counter) return null;
  return {
    id: counter.id,
    proposedUnitPriceMinor: counter.proposedUnitPriceMinor,
    proposedTotalMinor: counter.proposedTotalMinor,
    message: counter.message,
    status: counter.status,
    createdAt: counter.createdAt.toISOString(),
  };
}

export function serializeBid(bid: BidWithRelations): BidDto {
  const profile = bid.provider.photographerProfile;
  return {
    id: bid.id,
    requestId: bid.requestId,
    providerId: bid.providerId,
    photographerPublicId: profile?.publicId ?? null,
    photographerName: bid.provider.name,
    photographerRating: profile?.rating ?? 5.0,
    photographerReviewCount: profile?.reviewCount ?? 0,
    photographerResponseMinutes: profile?.responseMinutes ?? 15,
    photographerCoverImage: profile?.coverImage ?? null,
    packageId: bid.packageId,
    priceUnit: bid.priceUnit,
    unitPriceMinor: bid.unitPriceMinor,
    includedCount: bid.includedCount,
    extraUnitPriceMinor: bid.extraUnitPriceMinor,
    estimatedTotalMinor: bid.estimatedTotalMinor,
    deliveryHours: bid.deliveryHours,
    message: bid.message,
    status: bid.status,
    revision: bid.revision,
    currency: bid.currency,
    counter: serializeCounter(bid.counter),
    createdAt: bid.createdAt.toISOString(),
  };
}

export function serializeQuoteRequestForTourist(req: QuoteRequestWithRelations): QuoteRequestDto {
  return {
    id: req.id,
    publicRef: req.publicRef,
    destinationSlug: req.destination.slug,
    destinationName: req.destination.name,
    spotSlug: req.spot?.slug ?? null,
    spotName: req.spot?.name ?? null,
    shootDate: req.shootDate,
    timeWindow: req.timeWindow,
    partySize: req.partySize,
    style: req.style,
    expectedCount: req.expectedCount,
    budgetMinor: req.budgetMinor,
    currency: req.currency,
    notes: req.notes,
    bidsCloseAt: req.bidsCloseAt.toISOString(),
    status: req.status,
    createdAt: req.createdAt.toISOString(),
    bids: req.bids.map(serializeBid),
  };
}

export function serializeQuoteRequestForProvider(
  req: QuoteRequestWithRelations,
  providerIds: string[],
): QuoteRequestDto {
  const providerSet = new Set(providerIds);
  const myBid = req.bids.find((b) => providerSet.has(b.providerId)) ?? null;
  return {
    id: req.id,
    publicRef: req.publicRef,
    destinationSlug: req.destination.slug,
    destinationName: req.destination.name,
    spotSlug: req.spot?.slug ?? null,
    spotName: req.spot?.name ?? null,
    shootDate: req.shootDate,
    timeWindow: req.timeWindow,
    partySize: req.partySize,
    style: req.style,
    expectedCount: req.expectedCount,
    budgetMinor: req.budgetMinor,
    currency: req.currency,
    notes: req.notes,
    bidsCloseAt: req.bidsCloseAt.toISOString(),
    status: req.status,
    createdAt: req.createdAt.toISOString(),
    myBid: myBid ? serializeBid(myBid) : null,
  };
}

export function serializeJobPreview(p: PhotoJobWithRelations['previews'][number]): JobPreviewDto {
  return {
    id: p.id,
    imageUrl: p.imageUrl,
    caption: p.caption,
    sortOrder: p.sortOrder,
    selected: p.selected,
  };
}

export function serializeJobMessage(m: PhotoJobWithRelations['messages'][number]): JobMessageDto {
  return {
    id: m.id,
    senderUserId: m.senderUserId,
    senderName: m.sender.name,
    senderRole: m.sender.role,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
  };
}

export function serializeJobPayment(p: PhotoJobWithRelations['payments'][number]): JobPaymentDto {
  return {
    id: p.id,
    type: p.type,
    purpose: p.purpose,
    provider: p.provider,
    method: p.method,
    status: p.status,
    amountMinor: p.amountMinor,
    currency: p.currency,
    externalRef: p.externalRef,
    createdAt: p.createdAt.toISOString(),
  };
}

export function serializePhotoJob(job: PhotoJobWithRelations): PhotoJobDto {
  return {
    ticket: new TicketService().ticketFor(
      job.publicRef,
      ['PENDING_PAYMENT', 'AWAITING_APPROVAL', 'CANCELLED', 'DISPUTED'].includes(job.status)
        ? job.status
        : 'CONFIRMED',
    ),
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
    deliveryLink: job.deliveryLink,
    deliveredAt: job.deliveredAt?.toISOString() ?? null,
    settledAt: job.settledAt?.toISOString() ?? null,
    disputeReason: job.disputeReason,
    disputeResolution: job.disputeResolution,
    rating: job.rating,
    reviewComment: job.reviewComment,
    reviewedAt: job.reviewedAt?.toISOString() ?? null,
    currency: job.currency,
    previews: [...job.previews].sort((a, b) => a.sortOrder - b.sortOrder).map(serializeJobPreview),
    messages: [...job.messages]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(serializeJobMessage),
    payments: [...job.payments]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(serializeJobPayment),
    createdAt: job.createdAt.toISOString(),
  };
}

import { Injectable } from '@nestjs/common';
import {
  LOST_FOUND_LIMITS,
  LOST_FOUND_PUBLIC_STATUSES,
  type FoundItemBoardDto,
  type FoundItemDetailDto,
  type FoundItemPublicDto,
  type LostFoundClaimDto,
  type LostFoundDetailDto,
  type LostFoundOwnItemDto,
  type LostFoundStaffClaimDto,
  type LostFoundStaffItemDto,
  type LostFoundStaffRowDto,
  type LostFoundStatus,
  type MyLostFoundDto,
  type SubmitClaimResultDto,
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
import { dhakaDateKey } from '../../common/time/dhaka';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../messaging/notifications.service';
import { WorkspaceScopeService, type Scope } from '../workspaces/workspace-scope.service';
import type {
  BoardQueryDto,
  CreateLostFoundReportDto,
  DisposeItemDto,
  HandoverDto,
  LogFoundItemDto,
  QuestionInputDto,
  ReceiveFoundItemDto,
  RejectClaimDto,
  StaffListQueryDto,
  SubmitClaimDto,
} from './dto/lost-found.dto';
import {
  CLAIMABLE_STATUSES,
  MATCHABLE_STATUSES,
  MATCH_THRESHOLD,
  OPEN_CLAIM_STATUSES,
  canDispose,
  canOwnerClose,
  canRenew,
  claimPasses,
  countCorrect,
  expiryFrom,
  generateLostFoundRef,
  hashAnswer,
  scoreMatch,
  statusWithoutClaims,
} from './lost-found.rules';

type Tx = Prisma.TransactionClient;

const DAY_MS = 86_400_000;
const BOARD_PAGE = 20;
const STAFF_PAGE = 100;
/** A claim pickup must be booked within this many days. */
const PICKUP_WINDOW_DAYS = 14;
/** Claim submissions per user per hour, across all items. */
const CLAIM_RATE_LIMIT = 10;
const CLAIM_RATE_WINDOW_MS = 60 * 60 * 1000;

const PLACE_SELECT = {
  destination: { select: { slug: true, name: true } },
  spot: { select: { slug: true, name: true, latitude: true, longitude: true } },
} as const;

const CLAIM_SELECT = {
  publicRef: true,
  status: true,
  pickupAt: true,
  rejectReason: true,
  handedOverAt: true,
  createdAt: true,
  foundItem: { select: { publicRef: true, title: true } },
} as const;

const STAFF_INCLUDE = {
  ...PLACE_SELECT,
  reportedBy: { select: { name: true, role: true } },
  provider: { select: { name: true } },
  questions: { orderBy: { sortOrder: 'asc' }, select: { id: true, question: true } },
  media: { orderBy: { sortOrder: 'asc' }, select: { mediaId: true } },
  lostMatches: {
    orderBy: { score: 'desc' },
    include: { foundItem: { include: PLACE_SELECT } },
  },
  foundMatches: {
    orderBy: { score: 'desc' },
    include: { lostItem: { include: PLACE_SELECT } },
  },
  claims: {
    orderBy: { createdAt: 'desc' },
    include: {
      claimant: { select: { name: true } },
      foundItem: { select: { publicRef: true, title: true } },
      lostItem: { select: { publicRef: true } },
    },
  },
} satisfies Prisma.LostFoundItemInclude;

type PlaceItem = Prisma.LostFoundItemGetPayload<{ include: typeof PLACE_SELECT }>;
type StaffItem = Prisma.LostFoundItemGetPayload<{ include: typeof STAFF_INCLUDE }>;
type ClaimRow = Prisma.ClaimGetPayload<{ select: typeof CLAIM_SELECT }>;

function deskLabel(destinationName: string): string {
  return `Coastline desk, ${destinationName}`;
}

function place(row: { slug: string; name: string } | null): { slug: string; name: string } | null {
  return row ? { slug: row.slug, name: row.name } : null;
}

function encodeCursor(row: { createdAt: Date; id: string }): string {
  return Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString('base64url');
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } {
  const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  const createdAt = new Date(iso ?? '');
  if (!id || Number.isNaN(createdAt.getTime()) || !/^[0-9a-f-]{36}$/i.test(id)) {
    throw validation('Invalid cursor.');
  }
  return { createdAt, id };
}

/**
 * Lost and found (WP-21, workflows.md section 7). The API owns every
 * transition; desk scope comes from `desk_assignments` and provider scope from
 * `provider_members`, never from request input. Records outside scope answer
 * 404.
 */
@Injectable()
export class LostFoundService {
  private readonly claimTimestamps = new Map<string, number[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: WorkspaceScopeService,
    private readonly notifications: NotificationsService,
  ) {}

  /* ------------------------------------------------------------------------ */
  /* Serialisers: one per audience                                            */
  /* ------------------------------------------------------------------------ */

  toPublic(item: PlaceItem): FoundItemPublicDto {
    return {
      ref: item.publicRef,
      category: item.category,
      title: item.title,
      publicDescription: item.publicDescription,
      destination: place(item.destination)!,
      spot: place(item.spot),
      foundOn: dhakaDateKey(item.occurredFrom),
      desk: deskLabel(item.destination.name),
    };
  }

  private toClaim(claim: ClaimRow): LostFoundClaimDto {
    return {
      ref: claim.publicRef,
      foundItemRef: claim.foundItem.publicRef,
      foundItemTitle: claim.foundItem.title,
      status: claim.status,
      pickupAt: claim.pickupAt.toISOString(),
      rejectReason: claim.rejectReason,
      handedOverAt: claim.handedOverAt?.toISOString() ?? null,
      createdAt: claim.createdAt.toISOString(),
    };
  }

  private async toOwn(item: PlaceItem): Promise<LostFoundOwnItemDto> {
    const matches =
      item.kind === 'LOST'
        ? await this.prisma.lostFoundMatch.findMany({
            where: { lostItemId: item.id, status: { not: 'DISMISSED' } },
            orderBy: { score: 'desc' },
            include: { foundItem: { include: PLACE_SELECT } },
          })
        : [];
    return {
      ref: item.publicRef,
      kind: item.kind,
      category: item.category,
      title: item.title,
      publicDescription: item.publicDescription,
      destination: place(item.destination)!,
      spot: place(item.spot),
      occurredFrom: item.occurredFrom.toISOString(),
      occurredTo: item.occurredTo.toISOString(),
      status: item.status,
      expiresAt: item.expiresAt.toISOString(),
      createdAt: item.createdAt.toISOString(),
      desk: deskLabel(item.destination.name),
      matches: matches.map((match) => ({
        id: match.id,
        score: match.score,
        status: match.status,
        item: this.toPublic(match.foundItem),
      })),
    };
  }

  private toStaff(item: StaffItem): LostFoundStaffItemDto {
    const matchRows = [
      ...item.lostMatches.map((match) => ({ match, other: match.foundItem })),
      ...item.foundMatches.map((match) => ({ match, other: match.lostItem })),
    ];
    return {
      ref: item.publicRef,
      kind: item.kind,
      category: item.category,
      title: item.title,
      publicDescription: item.publicDescription,
      privateDetails: item.privateDetails,
      destination: place(item.destination)!,
      spot: place(item.spot),
      occurredFrom: item.occurredFrom.toISOString(),
      occurredTo: item.occurredTo.toISOString(),
      status: item.status,
      expiresAt: item.expiresAt.toISOString(),
      createdAt: item.createdAt.toISOString(),
      reportedBy: { name: item.reportedBy.name, role: item.reportedBy.role },
      providerName: item.provider?.name ?? null,
      contactPhone: item.contactPhone,
      storageLocation: item.storageLocation,
      receivedAt: item.receivedAt?.toISOString() ?? null,
      returnedAt: item.returnedAt?.toISOString() ?? null,
      disposal: item.disposal,
      disposalNote: item.disposalNote,
      disposedAt: item.disposedAt?.toISOString() ?? null,
      questions: item.questions,
      media: item.media.map((row) => ({ id: row.mediaId, url: `/api/v1/media/${row.mediaId}` })),
      matches: matchRows.map(({ match, other }) => ({
        id: match.id,
        score: match.score,
        status: match.status,
        item: {
          ref: other.publicRef,
          kind: other.kind,
          title: other.title,
          category: other.category,
          status: other.status,
          spot: place(other.spot),
          occurredFrom: other.occurredFrom.toISOString(),
          occurredTo: other.occurredTo.toISOString(),
        },
      })),
      claims: item.claims.map((claim) => this.toStaffClaim(claim)),
    };
  }

  private toStaffClaim(
    claim: Prisma.ClaimGetPayload<{
      include: {
        claimant: { select: { name: true } };
        foundItem: { select: { publicRef: true; title: true } };
        lostItem: { select: { publicRef: true } };
      };
    }>,
  ): LostFoundStaffClaimDto {
    return {
      ...this.toClaim(claim),
      claimantName: claim.claimant.name,
      contactPhone: claim.contactPhone,
      answersPassed: claim.answersPassed,
      idChecked: claim.idChecked,
      handoverNote: claim.handoverNote,
      lostItemRef: claim.lostItem?.publicRef ?? null,
    };
  }

  /* ------------------------------------------------------------------------ */
  /* Shared helpers                                                           */
  /* ------------------------------------------------------------------------ */

  private async resolvePlace(
    destinationSlug: string,
    spotSlug: string | undefined,
  ): Promise<{ destinationId: string; spotId: string | null }> {
    const destination = await this.prisma.destination.findFirst({
      where: { slug: destinationSlug, isActive: true },
      select: { id: true },
    });
    if (!destination) throw validation('Unknown destination.');
    if (!spotSlug) return { destinationId: destination.id, spotId: null };
    const spot = await this.prisma.spot.findFirst({
      where: { destinationId: destination.id, slug: spotSlug, isActive: true },
      select: { id: true },
    });
    if (!spot) throw validation('Unknown spot for this destination.');
    return { destinationId: destination.id, spotId: spot.id };
  }

  private parseWindow(fromRaw: string, toRaw: string, now: Date): { from: Date; to: Date } {
    const from = new Date(fromRaw);
    const to = new Date(toRaw);
    if (to < from) throw validation('The time window ends before it starts.');
    if (to.getTime() - from.getTime() > LOST_FOUND_LIMITS.maxWindowDays * DAY_MS) {
      throw validation(`The time window can be at most ${LOST_FOUND_LIMITS.maxWindowDays} days.`);
    }
    if (from.getTime() > now.getTime() + 60 * 60 * 1000) {
      throw validation('The time window cannot start in the future.');
    }
    if (now.getTime() - from.getTime() > 90 * DAY_MS) {
      throw validation('Report items from the last 90 days only.');
    }
    return { from, to: to > now ? now : to };
  }

  private async createQuestions(tx: Tx, itemId: string, inputs: QuestionInputDto[]): Promise<void> {
    await tx.verificationQuestion.createMany({
      data: inputs.map((input, index) => ({
        itemId,
        question: input.question.trim(),
        answerHash: hashAnswer(itemId, input.answer),
        sortOrder: index,
      })),
    });
  }

  /** Links uploaded images; they must be the actor's own unlinked LOST_FOUND uploads. */
  private async attachMedia(tx: Tx, actor: Actor, itemId: string, mediaIds: string[] = []) {
    const ids = [...new Set(mediaIds)];
    if (ids.length === 0) return;
    const rows = await tx.media.findMany({
      where: {
        id: { in: ids },
        ownerUserId: actor.id,
        purpose: 'LOST_FOUND',
        lostFoundMedia: null,
      },
      select: { id: true },
    });
    if (rows.length !== ids.length) {
      throw validation('Photos must be your own lost-and-found uploads, used once.');
    }
    await tx.media.updateMany({ where: { id: { in: ids } }, data: { visibility: 'PRIVATE' } });
    await tx.lostFoundMedia.createMany({
      data: ids.map((mediaId, sortOrder) => ({ itemId, mediaId, isPrivate: true, sortOrder })),
    });
  }

  /**
   * Scores open items of the other kind in the same destination and records
   * suggestions above the threshold (workflows.md section 7 step 3).
   */
  private async runMatching(tx: Tx, itemId: string): Promise<number> {
    const item = await tx.lostFoundItem.findUniqueOrThrow({
      where: { id: itemId },
      include: { spot: { select: { latitude: true, longitude: true } } },
    });
    if (!MATCHABLE_STATUSES.includes(item.status)) return 0;
    const candidates = await tx.lostFoundItem.findMany({
      where: {
        destinationId: item.destinationId,
        kind: item.kind === 'LOST' ? 'FOUND' : 'LOST',
        category: item.category,
        status: { in: MATCHABLE_STATUSES },
        reportedById: { not: item.reportedById },
      },
      include: { spot: { select: { latitude: true, longitude: true } } },
      take: 200,
    });
    const rows = candidates
      .map((candidate) => ({ candidate, score: scoreMatch(item, candidate) }))
      .filter(({ score }) => score >= MATCH_THRESHOLD)
      .map(({ candidate, score }) => ({
        lostItemId: item.kind === 'LOST' ? item.id : candidate.id,
        foundItemId: item.kind === 'FOUND' ? item.id : candidate.id,
        score,
      }));
    if (rows.length === 0) return 0;
    const created = await tx.lostFoundMatch.createMany({ data: rows, skipDuplicates: true });
    return created.count;
  }

  private async lockItem(tx: Tx, itemId: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM lost_found_items WHERE id = ${itemId}::uuid FOR UPDATE`;
  }

  /** A found item whose last open claim closed goes back to OPEN or MATCHED. */
  private async reconcileClaimPending(tx: Tx, itemId: string): Promise<void> {
    const item = await tx.lostFoundItem.findUniqueOrThrow({
      where: { id: itemId },
      select: { status: true },
    });
    if (item.status !== 'CLAIM_PENDING') return;
    const open = await tx.claim.count({
      where: { foundItemId: itemId, status: { in: OPEN_CLAIM_STATUSES } },
    });
    if (open > 0) return;
    const confirmed = await tx.lostFoundMatch.count({
      where: { foundItemId: itemId, status: 'CONFIRMED' },
    });
    await tx.lostFoundItem.update({
      where: { id: itemId },
      data: { status: statusWithoutClaims(confirmed > 0) },
    });
  }

  private async findByRef(ref: string) {
    const item = await this.prisma.lostFoundItem.findFirst({
      where: { publicRef: { equals: ref.trim(), mode: 'insensitive' } },
      include: PLACE_SELECT,
    });
    if (!item) throw notFound('Item not found.');
    return item;
  }

  /** Throws 404 unless the actor's desk scope covers the item's destination. */
  private async staffItemId(actor: Actor, ref: string): Promise<{ id: string; scope: Scope }> {
    const scope = await this.scope.deskScope(actor);
    const item = await this.prisma.lostFoundItem.findFirst({
      where: { publicRef: { equals: ref.trim(), mode: 'insensitive' } },
      select: { id: true, destinationId: true },
    });
    if (!item || !this.scope.inScope(scope, item.destinationId)) {
      throw notFound('Item not found.');
    }
    return { id: item.id, scope };
  }

  private async loadStaff(id: string): Promise<LostFoundStaffItemDto> {
    const item = await this.prisma.lostFoundItem.findUniqueOrThrow({
      where: { id },
      include: STAFF_INCLUDE,
    });
    return this.toStaff(item);
  }

  private checkClaimRate(userId: string, now: number): void {
    const recent = (this.claimTimestamps.get(userId) ?? []).filter(
      (at) => now - at < CLAIM_RATE_WINDOW_MS,
    );
    if (recent.length >= CLAIM_RATE_LIMIT) {
      throw unprocessable('Too many claim attempts. Try again later.', { rateLimited: true });
    }
    recent.push(now);
    this.claimTimestamps.set(userId, recent);
  }

  /* ------------------------------------------------------------------------ */
  /* Public and tourist                                                       */
  /* ------------------------------------------------------------------------ */

  async board(query: BoardQueryDto): Promise<FoundItemBoardDto> {
    const where: Prisma.LostFoundItemWhereInput = {
      kind: 'FOUND',
      status: { in: [...LOST_FOUND_PUBLIC_STATUSES] },
      destination: { isActive: true, ...(query.destination ? { slug: query.destination } : {}) },
      ...(query.spot ? { spot: { slug: query.spot } } : {}),
      ...(query.category ? { category: query.category } : {}),
    };
    if (query.cursor) {
      const cursor = decodeCursor(query.cursor);
      where.OR = [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, id: { lt: cursor.id } },
      ];
    }
    const rows = await this.prisma.lostFoundItem.findMany({
      where,
      include: PLACE_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: BOARD_PAGE + 1,
    });
    const page = rows.slice(0, BOARD_PAGE);
    return {
      items: page.map((row) => this.toPublic(row)),
      nextCursor: rows.length > BOARD_PAGE ? encodeCursor(page[page.length - 1]!) : null,
    };
  }

  async detail(ref: string, actor: Actor | undefined): Promise<LostFoundDetailDto> {
    const item = await this.findByRef(ref);
    if (actor && item.reportedById === actor.id) {
      return { view: 'owner', item: await this.toOwn(item) };
    }
    const isPublic =
      item.kind === 'FOUND' &&
      (LOST_FOUND_PUBLIC_STATUSES as readonly LostFoundStatus[]).includes(item.status);
    if (!isPublic) throw notFound('Item not found.');

    const questions = await this.prisma.verificationQuestion.findMany({
      where: { itemId: item.id },
      orderBy: { sortOrder: 'asc' },
      select: { question: true },
    });
    let viewer: FoundItemDetailDto['viewer'] = null;
    if (actor) {
      const [failed, claim] = await Promise.all([
        this.prisma.claimAttempt.count({
          where: { foundItemId: item.id, claimantId: actor.id, passed: false },
        }),
        this.prisma.claim.findFirst({
          where: { foundItemId: item.id, claimantId: actor.id },
          orderBy: { createdAt: 'desc' },
          select: CLAIM_SELECT,
        }),
      ]);
      const locked = failed >= LOST_FOUND_LIMITS.maxFailedAttempts;
      const hasOpenClaim = !!claim && OPEN_CLAIM_STATUSES.includes(claim.status);
      viewer = {
        canClaim:
          actor.role === 'TOURIST' &&
          !locked &&
          !hasOpenClaim &&
          questions.length >= LOST_FOUND_LIMITS.minQuestions &&
          CLAIMABLE_STATUSES.includes(item.status),
        isReporter: false,
        failedAttempts: failed,
        attemptsRemaining: Math.max(0, LOST_FOUND_LIMITS.maxFailedAttempts - failed),
        locked,
        claim: claim ? this.toClaim(claim) : null,
      };
    }
    return {
      view: 'public',
      item: {
        ...this.toPublic(item),
        status: item.status,
        questions: questions.map((row) => row.question),
        viewer,
      },
    };
  }

  async createReport(actor: Actor, dto: CreateLostFoundReportDto): Promise<LostFoundOwnItemDto> {
    if (dto.kind === 'LOST' && dto.questions?.length) {
      throw validation('Verification questions are set by whoever holds a found item.');
    }
    const now = new Date();
    const { destinationId, spotId } = await this.resolvePlace(dto.destination, dto.spot);
    const window = this.parseWindow(dto.occurredFrom, dto.occurredTo, now);

    const id = await this.prisma.$transaction(async (tx) => {
      const item = await tx.lostFoundItem.create({
        data: {
          publicRef: generateLostFoundRef('LF'),
          kind: dto.kind,
          destinationId,
          spotId,
          category: dto.category,
          title: dto.title.trim(),
          publicDescription: dto.publicDescription.trim(),
          privateDetails: dto.privateDetails?.trim() || null,
          occurredFrom: window.from,
          occurredTo: window.to,
          reportedById: actor.id,
          contactPhone: dto.contactPhone?.trim() || null,
          status: dto.kind === 'LOST' ? 'OPEN' : 'AWAITING_DROPOFF',
          expiresAt: expiryFrom(now),
        },
        select: { id: true, publicRef: true },
      });
      if (dto.questions?.length) await this.createQuestions(tx, item.id, dto.questions);
      await this.attachMedia(tx, actor, item.id, dto.mediaIds);
      if (dto.kind === 'LOST') await this.runMatching(tx, item.id);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: dto.kind === 'LOST' ? 'lost_found.lost_reported' : 'lost_found.found_reported',
          entityType: 'lost_found_item',
          entityId: item.id,
          details: { ref: item.publicRef },
        },
        tx,
      );
      return item.id;
    });
    const item = await this.prisma.lostFoundItem.findUniqueOrThrow({
      where: { id },
      include: PLACE_SELECT,
    });
    return this.toOwn(item);
  }

  async mine(actor: Actor): Promise<MyLostFoundDto> {
    const [items, claims] = await Promise.all([
      this.prisma.lostFoundItem.findMany({
        where: { reportedById: actor.id, providerId: null },
        include: PLACE_SELECT,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.claim.findMany({
        where: { claimantId: actor.id },
        select: CLAIM_SELECT,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);
    return {
      items: await Promise.all(items.map((item) => this.toOwn(item))),
      claims: claims.map((claim) => this.toClaim(claim)),
    };
  }

  async closeOwn(actor: Actor, ref: string): Promise<LostFoundOwnItemDto> {
    const item = await this.findByRef(ref);
    if (item.reportedById !== actor.id || item.providerId) throw notFound('Item not found.');
    if (!canOwnerClose(item.kind, item.status)) {
      throw conflict(`This report cannot be closed while it is ${item.status}.`);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.lostFoundItem.update({ where: { id: item.id }, data: { status: 'CLOSED' } });
      await tx.lostFoundMatch.updateMany({
        where: { OR: [{ lostItemId: item.id }, { foundItemId: item.id }], status: 'SUGGESTED' },
        data: { status: 'DISMISSED' },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'lost_found.closed_by_owner',
          entityType: 'lost_found_item',
          entityId: item.id,
        },
        tx,
      );
    });
    return this.toOwn({ ...item, status: 'CLOSED' });
  }

  async renewOwn(actor: Actor, ref: string): Promise<LostFoundOwnItemDto> {
    const item = await this.findByRef(ref);
    if (item.reportedById !== actor.id || item.providerId) throw notFound('Item not found.');
    if (!canRenew(item.kind, item.status)) {
      throw conflict(`This report cannot be renewed while it is ${item.status}.`);
    }
    const expiresAt = expiryFrom(new Date());
    const status = item.status === 'EXPIRED' ? 'OPEN' : item.status;
    await this.prisma.$transaction(async (tx) => {
      await tx.lostFoundItem.update({ where: { id: item.id }, data: { status, expiresAt } });
      if (status === 'OPEN') await this.runMatching(tx, item.id);
    });
    return this.toOwn({ ...item, status, expiresAt });
  }

  async submitClaim(actor: Actor, ref: string, dto: SubmitClaimDto): Promise<SubmitClaimResultDto> {
    if (actor.role !== 'TOURIST') throw forbidden('Only visitors can claim an item.');
    const now = new Date();
    this.checkClaimRate(actor.id, now.getTime());
    const item = await this.findByRef(ref);
    if (item.kind !== 'FOUND') throw notFound('Item not found.');

    const pickupAt = new Date(dto.pickupAt);
    if (pickupAt.getTime() < now.getTime() + 30 * 60 * 1000) {
      throw validation('Pick a collection time at least 30 minutes from now.');
    }
    if (pickupAt.getTime() > now.getTime() + PICKUP_WINDOW_DAYS * DAY_MS) {
      throw validation(`Pick a collection time within ${PICKUP_WINDOW_DAYS} days.`);
    }

    let lostItemId: string | null = null;
    if (dto.lostItemRef) {
      const lost = await this.prisma.lostFoundItem.findFirst({
        where: {
          publicRef: { equals: dto.lostItemRef, mode: 'insensitive' },
          reportedById: actor.id,
          kind: 'LOST',
          destinationId: item.destinationId,
          status: { in: MATCHABLE_STATUSES },
        },
        select: { id: true },
      });
      if (!lost) throw validation('Link one of your own open lost reports at this destination.');
      lostItemId = lost.id;
    }

    const outcome = await this.prisma.$transaction(async (tx) => {
      // Serialises attempts on this item so the lockout cannot be raced.
      await this.lockItem(tx, item.id);
      const current = await tx.lostFoundItem.findUniqueOrThrow({
        where: { id: item.id },
        select: { status: true, reportedById: true },
      });
      if (current.reportedById === actor.id) throw notFound('Item not found.');
      if (!CLAIMABLE_STATUSES.includes(current.status)) {
        throw conflict('This item is no longer open to claims.');
      }
      const failed = await tx.claimAttempt.count({
        where: { foundItemId: item.id, claimantId: actor.id, passed: false },
      });
      if (failed >= LOST_FOUND_LIMITS.maxFailedAttempts) {
        return { kind: 'locked' as const };
      }
      const open = await tx.claim.findFirst({
        where: { foundItemId: item.id, claimantId: actor.id, status: { in: OPEN_CLAIM_STATUSES } },
        select: { id: true },
      });
      if (open) throw conflict('You already have an open claim on this item.');

      const questions = await tx.verificationQuestion.findMany({
        where: { itemId: item.id },
        orderBy: { sortOrder: 'asc' },
        select: { answerHash: true },
      });
      if (questions.length < LOST_FOUND_LIMITS.minQuestions) {
        throw conflict('The desk has not set verification questions for this item yet.');
      }
      if (dto.answers.length !== questions.length) {
        throw validation(`Answer all ${questions.length} questions.`);
      }
      const correct = countCorrect(item.id, questions, dto.answers);
      const passed = claimPasses(correct, questions.length);
      await tx.claimAttempt.create({
        data: { foundItemId: item.id, claimantId: actor.id, passed, correctCount: correct },
      });
      if (!passed) {
        const remaining = LOST_FOUND_LIMITS.maxFailedAttempts - (failed + 1);
        if (remaining === 0) {
          await this.audit.record(
            {
              actorUserId: actor.id,
              action: 'lost_found.claims_locked',
              entityType: 'lost_found_item',
              entityId: item.id,
            },
            tx,
          );
        }
        return { kind: 'failed' as const, remaining };
      }
      const claim = await tx.claim.create({
        data: {
          publicRef: generateLostFoundRef('CLM'),
          foundItemId: item.id,
          claimantId: actor.id,
          lostItemId,
          answersPassed: true,
          pickupAt,
          contactPhone: dto.contactPhone?.trim() || null,
        },
        select: CLAIM_SELECT,
      });
      await tx.lostFoundItem.update({ where: { id: item.id }, data: { status: 'CLAIM_PENDING' } });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'lost_found.claim_submitted',
          entityType: 'claim',
          entityId: claim.publicRef,
          details: { item: item.publicRef },
        },
        tx,
      );
      return { kind: 'passed' as const, claim };
    });

    // The attempt row is committed before a failure is reported, so the
    // lockout counts it.
    if (outcome.kind === 'locked') {
      throw unprocessable('Claims on this item are locked after too many wrong answers.', {
        locked: true,
        attemptsRemaining: 0,
      });
    }
    if (outcome.kind === 'failed') {
      throw unprocessable(
        outcome.remaining > 0
          ? 'Those answers do not match. Check them and try again.'
          : 'Those answers do not match. Claims on this item are now locked.',
        { locked: outcome.remaining === 0, attemptsRemaining: outcome.remaining },
      );
    }
    return { claim: this.toClaim(outcome.claim) };
  }

  async cancelClaim(actor: Actor, ref: string): Promise<LostFoundClaimDto> {
    const claim = await this.prisma.claim.findFirst({
      where: { publicRef: { equals: ref.trim(), mode: 'insensitive' }, claimantId: actor.id },
      select: { id: true, foundItemId: true, status: true },
    });
    if (!claim) throw notFound('Claim not found.');
    if (!OPEN_CLAIM_STATUSES.includes(claim.status)) {
      throw conflict(`This claim is already ${claim.status}.`);
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.lockItem(tx, claim.foundItemId);
      const row = await tx.claim.update({
        where: { id: claim.id },
        data: { status: 'CANCELLED' },
        select: CLAIM_SELECT,
      });
      await this.reconcileClaimPending(tx, claim.foundItemId);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'lost_found.claim_cancelled',
          entityType: 'claim',
          entityId: row.publicRef,
        },
        tx,
      );
      return row;
    });
    return this.toClaim(updated);
  }

  /* ------------------------------------------------------------------------ */
  /* Desk, provider and admin                                                 */
  /* ------------------------------------------------------------------------ */

  async staffList(actor: Actor, query: StaffListQueryDto): Promise<LostFoundStaffRowDto[]> {
    const scope = await this.scope.deskScope(actor);
    return this.listRows({
      ...(scope === null ? {} : { destinationId: { in: scope } }),
      ...(query.kind ? { kind: query.kind } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { publicRef: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    });
  }

  private async listRows(where: Prisma.LostFoundItemWhereInput): Promise<LostFoundStaffRowDto[]> {
    const rows = await this.prisma.lostFoundItem.findMany({
      where,
      include: {
        ...PLACE_SELECT,
        _count: {
          select: {
            claims: { where: { status: { in: OPEN_CLAIM_STATUSES } } },
            foundMatches: { where: { status: 'SUGGESTED' } },
            lostMatches: { where: { status: 'SUGGESTED' } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: STAFF_PAGE,
    });
    return rows.map((row) => ({
      ref: row.publicRef,
      kind: row.kind,
      category: row.category,
      title: row.title,
      destination: place(row.destination)!,
      spot: place(row.spot),
      status: row.status,
      occurredFrom: row.occurredFrom.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      storageLocation: row.storageLocation,
      openClaims: row._count.claims,
      suggestedMatches: row._count.foundMatches + row._count.lostMatches,
    }));
  }

  async staffDetail(actor: Actor, ref: string): Promise<LostFoundStaffItemDto> {
    const { id } = await this.staffItemId(actor, ref);
    return this.loadStaff(id);
  }

  async logFoundAtDesk(actor: Actor, dto: LogFoundItemDto): Promise<LostFoundStaffItemDto> {
    const { destinationId, spotId } = await this.resolvePlace(dto.destination, dto.spot);
    const scope = await this.scope.deskScope(actor);
    if (!this.scope.inScope(scope, destinationId)) {
      throw forbidden('You can log items only at your assigned destinations.');
    }
    const id = await this.logFound(actor, dto, destinationId, spotId, null);
    return this.loadStaff(id);
  }

  async logFoundByProvider(actor: Actor, dto: LogFoundItemDto): Promise<LostFoundStaffRowDto> {
    const { destinationId, spotId } = await this.resolvePlace(dto.destination, dto.spot);
    const member = await this.prisma.providerMember.findFirst({
      where: { userId: actor.id, provider: { status: 'APPROVED', destinationId } },
      select: { providerId: true },
    });
    if (!member) {
      throw forbidden('You can log items only at a destination where your business operates.');
    }
    const id = await this.logFound(actor, dto, destinationId, spotId, member.providerId);
    const [row] = await this.listRows({ id });
    return row!;
  }

  private async logFound(
    actor: Actor,
    dto: LogFoundItemDto,
    destinationId: string,
    spotId: string | null,
    providerId: string | null,
  ): Promise<string> {
    const now = new Date();
    const window = this.parseWindow(dto.occurredFrom, dto.occurredTo, now);
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.lostFoundItem.create({
        data: {
          publicRef: generateLostFoundRef('LF'),
          kind: 'FOUND',
          destinationId,
          spotId,
          category: dto.category,
          title: dto.title.trim(),
          publicDescription: dto.publicDescription.trim(),
          privateDetails: dto.privateDetails?.trim() || null,
          occurredFrom: window.from,
          occurredTo: window.to,
          reportedById: actor.id,
          providerId,
          storageLocation: dto.storageLocation.trim(),
          status: 'OPEN',
          expiresAt: expiryFrom(now),
          receivedAt: now,
          receivedById: providerId ? null : actor.id,
        },
        select: { id: true, publicRef: true },
      });
      await this.createQuestions(tx, item.id, dto.questions);
      await this.attachMedia(tx, actor, item.id, dto.mediaIds);
      await this.runMatching(tx, item.id);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: providerId ? 'lost_found.logged_by_provider' : 'lost_found.logged_at_desk',
          entityType: 'lost_found_item',
          entityId: item.id,
          details: { ref: item.publicRef, ...(providerId ? { providerId } : {}) },
        },
        tx,
      );
      return item.id;
    });
  }

  async providerList(actor: Actor): Promise<LostFoundStaffRowDto[]> {
    // Approved providers only: a suspended or rejected business loses access.
    const providerIds = await this.scope.providerScope(actor);
    if (providerIds === null) return this.listRows({ providerId: { not: null } });
    if (providerIds.length === 0) return [];
    return this.listRows({ providerId: { in: providerIds } });
  }

  async receive(
    actor: Actor,
    ref: string,
    dto: ReceiveFoundItemDto,
  ): Promise<LostFoundStaffItemDto> {
    const { id } = await this.staffItemId(actor, ref);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.lockItem(tx, id);
      const item = await tx.lostFoundItem.findUniqueOrThrow({
        where: { id },
        select: { status: true, _count: { select: { questions: true } } },
      });
      if (item.status !== 'AWAITING_DROPOFF') {
        throw conflict('Only items waiting for drop-off can be received.');
      }
      if (item._count.questions === 0) {
        if (!dto.questions?.length) {
          throw validation('Add two or three verification questions when receiving the item.');
        }
        await this.createQuestions(tx, id, dto.questions);
      }
      await tx.lostFoundItem.update({
        where: { id },
        data: {
          status: 'OPEN',
          storageLocation: dto.storageLocation.trim(),
          receivedAt: now,
          receivedById: actor.id,
          expiresAt: expiryFrom(now),
        },
      });
      await this.runMatching(tx, id);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'lost_found.received',
          entityType: 'lost_found_item',
          entityId: id,
        },
        tx,
      );
    });
    return this.loadStaff(id);
  }

  async decideMatch(
    actor: Actor,
    matchId: string,
    decision: 'CONFIRMED' | 'DISMISSED',
  ): Promise<LostFoundStaffItemDto> {
    const scope = await this.scope.deskScope(actor);
    const match = /^[0-9a-f-]{36}$/i.test(matchId)
      ? await this.prisma.lostFoundMatch.findUnique({
          where: { id: matchId },
          include: {
            foundItem: { select: { id: true, destinationId: true } },
            lostItem: { select: { id: true, publicRef: true, reportedById: true } },
          },
        })
      : null;
    if (!match || !this.scope.inScope(scope, match.foundItem.destinationId)) {
      throw notFound('Match not found.');
    }
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.lostFoundMatch.updateMany({
        where: { id: match.id, status: 'SUGGESTED' },
        data: { status: decision, decidedById: actor.id, decidedAt: new Date() },
      });
      if (updated.count === 0) throw conflict('This match was already decided.');
      if (decision === 'CONFIRMED') {
        await tx.lostFoundItem.updateMany({
          where: { id: { in: [match.lostItemId, match.foundItemId] }, status: 'OPEN' },
          data: { status: 'MATCHED' },
        });
        await this.notifications.notify(
          {
            userId: match.lostItem.reportedById,
            kind: 'LOST_FOUND_MATCH',
            title: `Possible match for ${match.lostItem.publicRef}`,
            body: 'Coastline desk confirmed a potential match for your lost-item report.',
            link: `/help/lost-found/${encodeURIComponent(match.lostItem.publicRef)}`,
          },
          tx,
        );
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action:
            decision === 'CONFIRMED' ? 'lost_found.match_confirmed' : 'lost_found.match_dismissed',
          entityType: 'lost_found_match',
          entityId: match.id,
        },
        tx,
      );
    });
    return this.loadStaff(match.foundItem.id);
  }

  async claimsQueue(actor: Actor, status?: string): Promise<LostFoundStaffClaimDto[]> {
    const scope = await this.scope.deskScope(actor);
    const statuses = status ? [status as LostFoundStaffClaimDto['status']] : OPEN_CLAIM_STATUSES;
    const rows = await this.prisma.claim.findMany({
      where: {
        status: { in: statuses },
        ...(scope === null ? {} : { foundItem: { destinationId: { in: scope } } }),
      },
      include: {
        claimant: { select: { name: true } },
        foundItem: { select: { publicRef: true, title: true } },
        lostItem: { select: { publicRef: true } },
      },
      orderBy: { pickupAt: 'asc' },
      take: STAFF_PAGE,
    });
    return rows.map((row) => this.toStaffClaim(row));
  }

  private async staffClaim(actor: Actor, ref: string) {
    const scope = await this.scope.deskScope(actor);
    const claim = await this.prisma.claim.findFirst({
      where: { publicRef: { equals: ref.trim(), mode: 'insensitive' } },
      include: { foundItem: { select: { id: true, destinationId: true, publicRef: true } } },
    });
    if (!claim || !this.scope.inScope(scope, claim.foundItem.destinationId)) {
      throw notFound('Claim not found.');
    }
    return claim;
  }

  async verifyClaim(actor: Actor, ref: string): Promise<LostFoundStaffItemDto> {
    const claim = await this.staffClaim(actor, ref);
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.claim.updateMany({
        where: { id: claim.id, status: 'SUBMITTED', answersPassed: true },
        data: { status: 'VERIFIED', decidedById: actor.id, decidedAt: new Date() },
      });
      if (updated.count === 0) throw conflict('Only a submitted claim can be verified.');
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'lost_found.claim_verified',
          entityType: 'claim',
          entityId: claim.publicRef,
        },
        tx,
      );
    });
    return this.loadStaff(claim.foundItem.id);
  }

  async rejectClaim(
    actor: Actor,
    ref: string,
    dto: RejectClaimDto,
  ): Promise<LostFoundStaffItemDto> {
    const claim = await this.staffClaim(actor, ref);
    await this.prisma.$transaction(async (tx) => {
      await this.lockItem(tx, claim.foundItem.id);
      const updated = await tx.claim.updateMany({
        where: { id: claim.id, status: { in: OPEN_CLAIM_STATUSES } },
        data: {
          status: 'REJECTED',
          rejectReason: dto.reason.trim(),
          decidedById: actor.id,
          decidedAt: new Date(),
        },
      });
      if (updated.count === 0) throw conflict('Only an open claim can be rejected.');
      await this.reconcileClaimPending(tx, claim.foundItem.id);
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'lost_found.claim_rejected',
          entityType: 'claim',
          entityId: claim.publicRef,
        },
        tx,
      );
    });
    return this.loadStaff(claim.foundItem.id);
  }

  /**
   * Records the in-person handover (workflows.md section 7 step 5). Staff
   * confirm they checked photo ID; no document number is stored. The found
   * item and the claimant's lost report become RETURNED and every other open
   * claim on the item is rejected, all in one transaction.
   */
  async handover(actor: Actor, ref: string, dto: HandoverDto): Promise<LostFoundStaffItemDto> {
    const claim = await this.staffClaim(actor, ref);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.lockItem(tx, claim.foundItem.id);
      const [current, item] = await Promise.all([
        tx.claim.findUniqueOrThrow({ where: { id: claim.id } }),
        tx.lostFoundItem.findUniqueOrThrow({
          where: { id: claim.foundItem.id },
          select: { status: true },
        }),
      ]);
      if (current.status !== 'VERIFIED') {
        throw conflict('Verify the claim before handing the item over.');
      }
      if (item.status !== 'CLAIM_PENDING') {
        throw conflict('This item is no longer waiting for a handover.');
      }
      await tx.claim.update({
        where: { id: claim.id },
        data: {
          status: 'HANDED_OVER',
          idChecked: dto.idChecked,
          handoverNote: dto.note?.trim() || null,
          handedOverById: actor.id,
          handedOverAt: now,
        },
      });
      const others = await tx.claim.updateMany({
        where: {
          foundItemId: claim.foundItem.id,
          id: { not: claim.id },
          status: { in: OPEN_CLAIM_STATUSES },
        },
        data: {
          status: 'REJECTED',
          rejectReason: 'The item was handed over to its owner.',
          decidedById: actor.id,
          decidedAt: now,
        },
      });
      await tx.lostFoundItem.update({
        where: { id: claim.foundItem.id },
        data: { status: 'RETURNED', returnedAt: now },
      });

      const confirmedLost = await tx.lostFoundMatch.findMany({
        where: {
          foundItemId: claim.foundItem.id,
          status: 'CONFIRMED',
          lostItem: { reportedById: current.claimantId },
        },
        select: { lostItemId: true },
      });
      const lostIds = [
        ...new Set([
          ...(current.lostItemId ? [current.lostItemId] : []),
          ...confirmedLost.map((row) => row.lostItemId),
        ]),
      ];
      if (lostIds.length > 0) {
        await tx.lostFoundItem.updateMany({
          where: { id: { in: lostIds }, status: { in: MATCHABLE_STATUSES } },
          data: { status: 'RETURNED', returnedAt: now },
        });
      }
      await tx.lostFoundMatch.updateMany({
        where: { foundItemId: claim.foundItem.id, status: 'SUGGESTED' },
        data: { status: 'DISMISSED' },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'lost_found.handed_over',
          entityType: 'claim',
          entityId: claim.publicRef,
          details: {
            item: claim.foundItem.publicRef,
            idChecked: true,
            otherClaimsRejected: others.count,
          },
        },
        tx,
      );
    });
    return this.loadStaff(claim.foundItem.id);
  }

  async dispose(actor: Actor, ref: string, dto: DisposeItemDto): Promise<LostFoundStaffItemDto> {
    const { id } = await this.staffItemId(actor, ref);
    await this.prisma.$transaction(async (tx) => {
      await this.lockItem(tx, id);
      const item = await tx.lostFoundItem.findUniqueOrThrow({
        where: { id },
        select: { kind: true, status: true },
      });
      if (item.kind !== 'FOUND' || !canDispose(item.status)) {
        throw conflict('Only an expired found item can be disposed of.');
      }
      await tx.lostFoundItem.update({
        where: { id },
        data: {
          status: 'DISPOSED',
          disposal: dto.method,
          disposalNote: dto.note?.trim() || null,
          disposedAt: new Date(),
          disposedById: actor.id,
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: 'lost_found.disposed',
          entityType: 'lost_found_item',
          entityId: id,
          details: { method: dto.method },
        },
        tx,
      );
    });
    return this.loadStaff(id);
  }

  /**
   * Expiry (workflows.md section 7 step 6). Idempotent and batch-limited:
   * found items held past the holding period and lost reports past it become
   * EXPIRED; found items never dropped off close. Items with an open claim
   * wait for the claim to settle.
   */
  async expireDue(
    now: Date = new Date(),
    batch = 200,
  ): Promise<{ expired: number; closed: number }> {
    const due = await this.prisma.lostFoundItem.findMany({
      where: {
        expiresAt: { lte: now },
        status: { in: ['OPEN', 'MATCHED', 'AWAITING_DROPOFF'] },
      },
      select: { id: true, status: true },
      orderBy: { expiresAt: 'asc' },
      take: batch,
    });
    if (due.length === 0) return { expired: 0, closed: 0 };
    const toClose = due.filter((row) => row.status === 'AWAITING_DROPOFF').map((row) => row.id);
    const toExpire = due.filter((row) => row.status !== 'AWAITING_DROPOFF').map((row) => row.id);
    return this.prisma.$transaction(async (tx) => {
      const expired = await tx.lostFoundItem.updateMany({
        where: {
          id: { in: toExpire },
          status: { in: MATCHABLE_STATUSES },
          expiresAt: { lte: now },
        },
        data: { status: 'EXPIRED' },
      });
      const closed = await tx.lostFoundItem.updateMany({
        where: { id: { in: toClose }, status: 'AWAITING_DROPOFF', expiresAt: { lte: now } },
        data: { status: 'CLOSED' },
      });
      await tx.lostFoundMatch.updateMany({
        where: {
          status: 'SUGGESTED',
          OR: [
            { lostItemId: { in: due.map((row) => row.id) } },
            { foundItemId: { in: due.map((row) => row.id) } },
          ],
        },
        data: { status: 'DISMISSED' },
      });
      if (expired.count + closed.count > 0) {
        await this.audit.record(
          {
            actorUserId: null,
            action: 'lost_found.expiry_sweep',
            entityType: 'lost_found_item',
            entityId: 'batch',
            details: { expired: toExpire, closed: toClose },
          },
          tx,
        );
      }
      return { expired: expired.count, closed: closed.count };
    });
  }
}

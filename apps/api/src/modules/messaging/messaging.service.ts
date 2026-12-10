import { Injectable } from '@nestjs/common';
import type {
  ConversationDetailDto,
  ConversationSubjectType,
  ConversationSummaryDto,
  InboxDto,
  MessageDto,
} from '@coastline/api-contracts';
import { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { notFound, validation } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { WorkspaceScopeService } from '../workspaces/workspace-scope.service';
import type { CreateConversationDto, SendMessageDto } from './dto/messaging.dto';
import { NotificationsService } from './notifications.service';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ResolvedSubject {
  canonicalSubjectId: string;
  touristId: string;
  providerId: string | null;
  destinationId: string | null;
}

const CONVERSATION_INCLUDE = {
  tourist: { select: { id: true, name: true } },
  provider: { select: { id: true, publicId: true, name: true } },
} as const;

@Injectable()
export class MessagingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: WorkspaceScopeService,
    private readonly notifications: NotificationsService,
  ) {}

  async createOrGetConversation(
    actor: Actor,
    dto: CreateConversationDto,
  ): Promise<ConversationSummaryDto> {
    const resolved = await this.resolveSubject(actor, dto);

    const existing = await this.findExistingConversation(
      dto.subjectType,
      resolved.canonicalSubjectId,
      resolved.touristId,
      resolved.providerId,
    );
    if (existing) {
      return this.toSummary(existing, actor.id);
    }

    try {
      const created = await this.prisma.conversation.create({
        data: {
          subjectType: dto.subjectType,
          subjectId: resolved.canonicalSubjectId,
          touristId: resolved.touristId,
          providerId: resolved.providerId,
        },
        include: {
          ...CONVERSATION_INCLUDE,
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { select: { id: true, name: true } } },
          },
        },
      });
      return this.toSummary(created, actor.id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const retried = await this.findExistingConversation(
          dto.subjectType,
          resolved.canonicalSubjectId,
          resolved.touristId,
          resolved.providerId,
        );
        if (retried) return this.toSummary(retried, actor.id);
      }
      throw error;
    }
  }

  async getInbox(actor: Actor): Promise<InboxDto> {
    const providerIds = await this.callerProviderIds(actor);
    const deskDestinationIds =
      actor.role === 'DESK' ? await this.callerDeskDestinationIds(actor.id) : [];

    const orClauses: Prisma.ConversationWhereInput[] = [{ touristId: actor.id }];
    if (providerIds.length > 0) {
      orClauses.push({ providerId: { in: providerIds } });
    }

    // Desk staff can also see COMPLAINT / CLAIM threads in their assigned destinations.
    if (actor.role === 'DESK' && deskDestinationIds.length > 0) {
      const [complaints, claims] = await Promise.all([
        this.prisma.complaint.findMany({
          where: { destinationId: { in: deskDestinationIds } },
          select: { publicRef: true },
        }),
        this.prisma.claim.findMany({
          where: { foundItem: { destinationId: { in: deskDestinationIds } } },
          select: { publicRef: true },
        }),
      ]);
      if (complaints.length > 0) {
        orClauses.push({
          subjectType: 'COMPLAINT',
          subjectId: { in: complaints.map((c) => c.publicRef) },
        });
      }
      if (claims.length > 0) {
        orClauses.push({
          subjectType: 'CLAIM',
          subjectId: { in: claims.map((c) => c.publicRef) },
        });
      }
    }

    const [rows, notifications, unreadNotificationsCount] = await Promise.all([
      this.prisma.conversation.findMany({
        where: actor.role === 'ADMIN' ? {} : { OR: orClauses },
        orderBy: { updatedAt: 'desc' },
        take: 100,
        include: {
          ...CONVERSATION_INCLUDE,
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { select: { id: true, name: true } } },
          },
        },
      }),
      this.notifications.listForUser(actor.id),
      this.notifications.unreadCount(actor.id),
    ]);

    const conversationIds = rows.map((r) => r.id);
    const unreadGroups =
      conversationIds.length > 0
        ? await this.prisma.message.groupBy({
            by: ['conversationId'],
            where: {
              conversationId: { in: conversationIds },
              senderId: { not: actor.id },
              readAt: null,
            },
            _count: { _all: true },
          })
        : [];
    const unreadMap = new Map(unreadGroups.map((g) => [g.conversationId, g._count._all]));

    const conversations = rows.map((row) =>
      this.toSummary(row, actor.id, unreadMap.get(row.id) ?? 0),
    );
    const unreadMessagesCount = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

    return {
      conversations,
      notifications,
      unreadMessagesCount,
      unreadNotificationsCount,
      totalUnreadCount: unreadMessagesCount + unreadNotificationsCount,
    };
  }

  async getConversation(actor: Actor, conversationId: string): Promise<ConversationDetailDto> {
    if (!UUID_RE.test(conversationId)) {
      throw notFound('Conversation not found.');
    }

    const row = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        ...CONVERSATION_INCLUDE,
        messages: {
          orderBy: { createdAt: 'asc' },
          include: { sender: { select: { id: true, name: true } } },
        },
      },
    });
    if (!row || !(await this.canAccessConversation(actor, row))) {
      throw notFound('Conversation not found.');
    }

    const now = new Date();
    const hasUnreadIncoming = row.messages.some(
      (m) => m.senderId !== actor.id && m.readAt === null,
    );
    if (hasUnreadIncoming) {
      await this.prisma.message.updateMany({
        where: {
          conversationId: row.id,
          senderId: { not: actor.id },
          readAt: null,
        },
        data: { readAt: now },
      });
    }

    return {
      id: row.id,
      subjectType: row.subjectType,
      subjectId: row.subjectId,
      subjectLabel: this.subjectLabel(row.subjectType, row.subjectId),
      subjectLink: this.subjectLink(row.subjectType, row.subjectId),
      tourist: row.tourist,
      provider: row.provider,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      messages: row.messages.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        senderId: m.senderId,
        senderName: m.sender.name,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
        readAt: m.readAt
          ? m.readAt.toISOString()
          : m.senderId !== actor.id
            ? now.toISOString()
            : null,
      })),
    };
  }

  async sendMessage(
    actor: Actor,
    conversationId: string,
    dto: SendMessageDto,
  ): Promise<MessageDto> {
    if (!UUID_RE.test(conversationId)) {
      throw notFound('Conversation not found.');
    }

    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        tourist: { select: { id: true, name: true } },
        provider: { select: { id: true, name: true } },
      },
    });
    if (!conversation || !(await this.canAccessConversation(actor, conversation))) {
      throw notFound('Conversation not found.');
    }

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderId: actor.id,
          body: dto.body,
        },
        include: { sender: { select: { id: true, name: true } } },
      });

      await tx.conversation.update({
        where: { id: conversation.id },
        data: { updatedAt: created.createdAt },
      });

      const preview = dto.body.length > 120 ? `${dto.body.slice(0, 117)}...` : dto.body;
      const subjectLabel = this.subjectLabel(conversation.subjectType, conversation.subjectId);

      if (actor.id === conversation.touristId) {
        if (conversation.providerId) {
          await this.notifications.notifyProviderMembers(
            conversation.providerId,
            {
              kind: 'MESSAGE',
              title: `New message from ${actor.name}`,
              body: `${subjectLabel}: ${preview}`,
              link: `/provider/inbox?thread=${conversation.id}`,
            },
            actor.id,
            tx,
          );
        }
      } else {
        const senderLabel = conversation.provider?.name ?? actor.name;
        await this.notifications.notify(
          {
            userId: conversation.touristId,
            kind: 'MESSAGE',
            title: `New message from ${senderLabel}`,
            body: `${subjectLabel}: ${preview}`,
            link: `/inbox?thread=${conversation.id}`,
          },
          tx,
        );
      }

      return created;
    });

    return {
      id: message.id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      senderName: message.sender.name,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
      readAt: message.readAt ? message.readAt.toISOString() : null,
    };
  }

  private async findExistingConversation(
    subjectType: ConversationSubjectType,
    subjectId: string,
    touristId: string,
    providerId: string | null,
  ) {
    return this.prisma.conversation.findFirst({
      where: {
        subjectType,
        subjectId,
        touristId,
        providerId,
      },
      include: {
        ...CONVERSATION_INCLUDE,
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: { id: true, name: true } } },
        },
      },
    });
  }

  private async callerProviderIds(actor: Actor): Promise<string[]> {
    if (actor.role !== 'PROVIDER' && actor.role !== 'ADMIN') return [];
    const rows = await this.prisma.providerMember.findMany({
      where: { userId: actor.id },
      select: { providerId: true },
    });
    return rows.map((r) => r.providerId);
  }

  private async callerDeskDestinationIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.deskAssignment.findMany({
      where: { userId },
      select: { destinationId: true },
    });
    return rows.map((r) => r.destinationId);
  }

  private async canAccessConversation(
    actor: Actor,
    conversation: {
      touristId: string;
      providerId: string | null;
      subjectType: ConversationSubjectType;
      subjectId: string;
    },
  ): Promise<boolean> {
    if (actor.role === 'ADMIN') return true;
    if (conversation.touristId === actor.id) return true;

    if (conversation.providerId) {
      const providerIds = await this.callerProviderIds(actor);
      if (providerIds.includes(conversation.providerId)) return true;
    }

    if (actor.role === 'DESK') {
      const destIds = await this.callerDeskDestinationIds(actor.id);
      if (destIds.length === 0) return false;
      if (conversation.subjectType === 'COMPLAINT') {
        const complaint = await this.prisma.complaint.findUnique({
          where: { publicRef: conversation.subjectId },
          select: { destinationId: true },
        });
        return Boolean(complaint && destIds.includes(complaint.destinationId));
      }
      if (conversation.subjectType === 'CLAIM') {
        const claim = await this.prisma.claim.findUnique({
          where: { publicRef: conversation.subjectId },
          select: { foundItem: { select: { destinationId: true } } },
        });
        return Boolean(claim && destIds.includes(claim.foundItem.destinationId));
      }
    }

    return false;
  }

  private async resolveSubject(actor: Actor, dto: CreateConversationDto): Promise<ResolvedSubject> {
    const callerProviders = await this.callerProviderIds(actor);
    const isUuid = UUID_RE.test(dto.subjectId);

    switch (dto.subjectType) {
      case 'BOOKING': {
        const refWhere = isUuid
          ? {
              OR: [
                { id: dto.subjectId },
                { publicRef: { equals: dto.subjectId, mode: 'insensitive' as const } },
              ],
            }
          : { publicRef: { equals: dto.subjectId, mode: 'insensitive' as const } };

        const [order, reservation, foodOrder, offering, photoJob, rideJob] = await Promise.all([
          this.prisma.order.findFirst({
            where: refWhere,
            select: {
              publicRef: true,
              touristId: true,
              items: {
                take: 1,
                select: {
                  sunbed: {
                    select: { beachPoint: { select: { providerId: true } } },
                  },
                },
              },
              hotelBookings: {
                take: 1,
                select: { hotel: { select: { providerId: true } } },
              },
            },
          }),
          this.prisma.tableReservation.findFirst({
            where: refWhere,
            select: {
              publicRef: true,
              touristId: true,
              venue: { select: { providerId: true } },
            },
          }),
          this.prisma.foodOrder.findFirst({
            where: refWhere,
            select: {
              publicRef: true,
              touristId: true,
              venue: { select: { providerId: true } },
            },
          }),
          this.prisma.offeringBooking.findFirst({
            where: refWhere,
            select: {
              publicRef: true,
              touristId: true,
              providerId: true,
            },
          }),
          this.prisma.photoJob.findFirst({
            where: refWhere,
            select: {
              publicRef: true,
              touristId: true,
              providerId: true,
            },
          }),
          this.prisma.rideJob.findFirst({
            where: refWhere,
            select: {
              publicRef: true,
              touristId: true,
              providerId: true,
            },
          }),
        ]);

        let subject: ResolvedSubject | null = null;
        if (order) {
          const providerId =
            order.items[0]?.sunbed.beachPoint.providerId ??
            order.hotelBookings[0]?.hotel.providerId ??
            null;
          subject = {
            canonicalSubjectId: order.publicRef,
            touristId: order.touristId,
            providerId,
            destinationId: null,
          };
        } else if (reservation) {
          subject = {
            canonicalSubjectId: reservation.publicRef,
            touristId: reservation.touristId,
            providerId: reservation.venue.providerId,
            destinationId: null,
          };
        } else if (foodOrder) {
          subject = {
            canonicalSubjectId: foodOrder.publicRef,
            touristId: foodOrder.touristId,
            providerId: foodOrder.venue.providerId,
            destinationId: null,
          };
        } else if (offering) {
          subject = {
            canonicalSubjectId: offering.publicRef,
            touristId: offering.touristId,
            providerId: offering.providerId,
            destinationId: null,
          };
        } else if (photoJob) {
          subject = {
            canonicalSubjectId: photoJob.publicRef,
            touristId: photoJob.touristId,
            providerId: photoJob.providerId,
            destinationId: null,
          };
        } else if (rideJob) {
          subject = {
            canonicalSubjectId: rideJob.publicRef,
            touristId: rideJob.touristId,
            providerId: rideJob.providerId,
            destinationId: null,
          };
        }

        if (!subject) throw notFound('Subject not found.');
        const isParticipant =
          actor.role === 'ADMIN' ||
          subject.touristId === actor.id ||
          (subject.providerId !== null && callerProviders.includes(subject.providerId));
        if (!isParticipant) throw notFound('Subject not found.');
        return subject;
      }

      case 'REQUEST': {
        const refWhere = isUuid
          ? {
              OR: [
                { id: dto.subjectId },
                { publicRef: { equals: dto.subjectId, mode: 'insensitive' as const } },
              ],
            }
          : { publicRef: { equals: dto.subjectId, mode: 'insensitive' as const } };

        const [quoteReq, rideReq] = await Promise.all([
          this.prisma.quoteRequest.findFirst({
            where: refWhere,
            select: {
              publicRef: true,
              touristId: true,
              bids: { select: { providerId: true } },
            },
          }),
          this.prisma.rideQuoteRequest.findFirst({
            where: refWhere,
            select: {
              publicRef: true,
              touristId: true,
              bids: { select: { providerId: true } },
            },
          }),
        ]);

        const req = quoteReq ?? rideReq;
        if (!req) throw notFound('Subject not found.');

        const bidProviderIds = new Set(req.bids.map((b) => b.providerId));
        let providerId: string | null = null;

        if (actor.role === 'ADMIN' || req.touristId === actor.id) {
          if (!dto.providerId) {
            throw validation('providerId is required to message a provider on a request.');
          }
          if (!bidProviderIds.has(dto.providerId)) {
            throw notFound('Subject not found.');
          }
          providerId = dto.providerId;
        } else if (callerProviders.length > 0) {
          const matchingProvider = dto.providerId
            ? callerProviders.includes(dto.providerId) && bidProviderIds.has(dto.providerId)
              ? dto.providerId
              : null
            : (callerProviders.find((pid) => bidProviderIds.has(pid)) ?? null);
          if (!matchingProvider) throw notFound('Subject not found.');
          providerId = matchingProvider;
        } else {
          throw notFound('Subject not found.');
        }

        return {
          canonicalSubjectId: req.publicRef,
          touristId: req.touristId,
          providerId,
          destinationId: null,
        };
      }

      case 'COMPLAINT': {
        const complaint = await this.prisma.complaint.findFirst({
          where: isUuid
            ? {
                OR: [
                  { id: dto.subjectId },
                  { publicRef: { equals: dto.subjectId, mode: 'insensitive' as const } },
                ],
              }
            : { publicRef: { equals: dto.subjectId, mode: 'insensitive' as const } },
          select: {
            publicRef: true,
            touristId: true,
            providerId: true,
            destinationId: true,
          },
        });
        if (!complaint) throw notFound('Subject not found.');

        const deskDests =
          actor.role === 'DESK' ? await this.callerDeskDestinationIds(actor.id) : [];
        const isParticipant =
          actor.role === 'ADMIN' ||
          complaint.touristId === actor.id ||
          (complaint.providerId !== null && callerProviders.includes(complaint.providerId)) ||
          (actor.role === 'DESK' && deskDests.includes(complaint.destinationId));
        if (!isParticipant) throw notFound('Subject not found.');

        return {
          canonicalSubjectId: complaint.publicRef,
          touristId: complaint.touristId,
          providerId: complaint.providerId,
          destinationId: complaint.destinationId,
        };
      }

      case 'CLAIM': {
        const claim = await this.prisma.claim.findFirst({
          where: isUuid
            ? {
                OR: [
                  { id: dto.subjectId },
                  { publicRef: { equals: dto.subjectId, mode: 'insensitive' as const } },
                ],
              }
            : { publicRef: { equals: dto.subjectId, mode: 'insensitive' as const } },
          select: {
            publicRef: true,
            claimantId: true,
            foundItem: {
              select: {
                destinationId: true,
                providerId: true,
              },
            },
          },
        });
        if (!claim) throw notFound('Subject not found.');

        const deskDests =
          actor.role === 'DESK' ? await this.callerDeskDestinationIds(actor.id) : [];
        const isParticipant =
          actor.role === 'ADMIN' ||
          claim.claimantId === actor.id ||
          (claim.foundItem.providerId !== null &&
            callerProviders.includes(claim.foundItem.providerId)) ||
          (actor.role === 'DESK' && deskDests.includes(claim.foundItem.destinationId));
        if (!isParticipant) throw notFound('Subject not found.');

        return {
          canonicalSubjectId: claim.publicRef,
          touristId: claim.claimantId,
          providerId: claim.foundItem.providerId,
          destinationId: claim.foundItem.destinationId,
        };
      }

      default:
        throw validation('Unsupported conversation subject type.');
    }
  }

  private subjectLabel(subjectType: ConversationSubjectType, subjectId: string): string {
    switch (subjectType) {
      case 'BOOKING':
        return `Booking ${subjectId}`;
      case 'REQUEST':
        return `Request ${subjectId}`;
      case 'COMPLAINT':
        return `Complaint ${subjectId}`;
      case 'CLAIM':
        return `Claim ${subjectId}`;
      default:
        return subjectId;
    }
  }

  private subjectLink(subjectType: ConversationSubjectType, subjectId: string): string | null {
    switch (subjectType) {
      case 'BOOKING':
        return `/trips/${encodeURIComponent(subjectId)}`;
      case 'COMPLAINT':
        return `/help/complaints/${encodeURIComponent(subjectId)}`;
      case 'REQUEST':
        return `/search?type=photographers`;
      case 'CLAIM':
        return `/help/lost-found`;
      default:
        return null;
    }
  }

  private toSummary(
    row: {
      id: string;
      subjectType: ConversationSubjectType;
      subjectId: string;
      tourist: { id: string; name: string };
      provider: { id: string; publicId: string; name: string } | null;
      createdAt: Date;
      updatedAt: Date;
      messages: Array<{
        id: string;
        senderId: string;
        body: string;
        createdAt: Date;
        readAt: Date | null;
        sender: { id: string; name: string };
      }>;
    },
    viewerId: string,
    unreadCount?: number,
  ): ConversationSummaryDto {
    const latest = row.messages[0] ?? null;
    const computedUnread =
      unreadCount !== undefined
        ? unreadCount
        : latest && latest.senderId !== viewerId && latest.readAt === null
          ? 1
          : 0;

    return {
      id: row.id,
      subjectType: row.subjectType,
      subjectId: row.subjectId,
      subjectLabel: this.subjectLabel(row.subjectType, row.subjectId),
      subjectLink: this.subjectLink(row.subjectType, row.subjectId),
      tourist: row.tourist,
      provider: row.provider,
      lastMessage: latest
        ? {
            id: latest.id,
            senderId: latest.senderId,
            senderName: latest.sender.name,
            body: latest.body,
            createdAt: latest.createdAt.toISOString(),
          }
        : null,
      unreadCount: computedUnread,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

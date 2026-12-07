import { Injectable } from '@nestjs/common';
import type {
  MarkNotificationsReadResponse,
  NotificationDto,
  NotificationKind,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import { validation } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { MarkNotificationsReadDto } from './dto/messaging.dto';

export interface NotifyInput {
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link?: string | null;
}

type DbClient = Prisma.TransactionClient | PrismaService;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async notify(input: NotifyInput, tx?: Prisma.TransactionClient): Promise<void> {
    const db: DbClient = tx ?? this.prisma;
    await db.notification.create({
      data: {
        userId: input.userId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
      },
    });
  }

  async notifyMany(inputs: NotifyInput[], tx?: Prisma.TransactionClient): Promise<void> {
    if (inputs.length === 0) return;
    const db: DbClient = tx ?? this.prisma;
    await db.notification.createMany({
      data: inputs.map((input) => ({
        userId: input.userId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
      })),
    });
  }

  async notifyProviderMembers(
    providerId: string,
    payload: Omit<NotifyInput, 'userId'>,
    excludeUserId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const db: DbClient = tx ?? this.prisma;
    const members = await db.providerMember.findMany({
      where: {
        providerId,
        ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
      },
      select: { userId: true },
    });
    if (members.length === 0) return;
    await this.notifyMany(
      members.map((m) => ({
        userId: m.userId,
        ...payload,
      })),
      tx,
    );
  }

  async listForUser(userId: string, limit = 50): Promise<NotificationDto[]> {
    const rows = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind as NotificationKind,
      title: row.title,
      body: row.body,
      link: row.link,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, readAt: null },
    });
  }

  async markRead(
    userId: string,
    dto: MarkNotificationsReadDto,
  ): Promise<MarkNotificationsReadResponse> {
    const hasIds = Array.isArray(dto.ids) && dto.ids.length > 0;
    if (!dto.all && !hasIds) {
      throw validation('Provide notification ids or set all to true.');
    }

    const now = new Date();
    const result = await this.prisma.notification.updateMany({
      where: {
        userId,
        readAt: null,
        ...(dto.all ? {} : { id: { in: dto.ids } }),
      },
      data: { readAt: now },
    });

    const unreadNotificationsCount = await this.unreadCount(userId);
    return {
      markedCount: result.count,
      unreadNotificationsCount,
    };
  }
}

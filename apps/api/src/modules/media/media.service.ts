import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import {
  MEDIA_PURPOSES,
  MEDIA_SIZES,
  type MediaDto,
  type MediaPurpose,
  type MediaSize,
  type MediaVisibility,
} from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import {
  forbidden,
  notFound,
  unauthenticated,
  unprocessable,
  validation,
} from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { MediaStoragePort } from './media-storage.port';

export const MAX_MEDIA_BYTES = 8 * 1024 * 1024;
const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

const PRIVATE_PURPOSES = new Set<MediaPurpose>([
  'PROVIDER_DOC',
  'JOB_PREVIEW',
  'COMPLAINT',
  'LOST_FOUND',
]);

const SIZE_WIDTHS: Record<MediaSize, number> = {
  thumb: 360,
  medium: 960,
  full: 1920,
};

function detectImageMime(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

@Injectable()
export class MediaService {
  private readonly uploadTimestamps = new Map<string, number[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: MediaStoragePort,
  ) {}

  private checkRateLimit(userId: string): void {
    const now = Date.now();
    const recent = (this.uploadTimestamps.get(userId) ?? []).filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
    );
    if (recent.length >= RATE_LIMIT_MAX) {
      throw new HttpException(
        { code: 'RATE_LIMITED', message: 'Upload rate limit exceeded. Try again shortly.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    this.uploadTimestamps.set(userId, recent);
  }

  async uploadImage(
    actor: Actor,
    file: { buffer: Buffer; originalname?: string; size?: number } | undefined,
    purposeRaw: string | undefined,
    visibilityRaw?: string,
    credit?: string,
  ): Promise<MediaDto> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw validation('Image file is required.');
    }
    if (file.buffer.length > MAX_MEDIA_BYTES) {
      throw unprocessable('Image exceeds the 8 MB size limit.');
    }

    const purpose = (purposeRaw || 'LISTING').toUpperCase() as MediaPurpose;
    if (!MEDIA_PURPOSES.includes(purpose)) {
      throw validation(`Invalid media purpose: ${purposeRaw}`);
    }

    this.checkRateLimit(actor.id);

    const detectedMime = detectImageMime(file.buffer);
    if (!detectedMime) {
      throw unprocessable('Only JPEG, PNG, and WebP images are supported.');
    }

    let visibility: MediaVisibility =
      visibilityRaw?.toUpperCase() === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
    if (PRIVATE_PURPOSES.has(purpose)) {
      visibility = 'PRIVATE';
    }

    const storagePrefix = randomUUID();
    let fullMeta: { width: number; height: number; bytes: number } | null = null;

    try {
      for (const size of MEDIA_SIZES) {
        const rendered = await sharp(file.buffer)
          .rotate()
          .resize({ width: SIZE_WIDTHS[size], withoutEnlargement: true })
          .webp({ quality: size === 'thumb' ? 78 : size === 'medium' ? 82 : 84 })
          .toBuffer({ resolveWithObject: true });

        await this.storage.put(`${storagePrefix}/${size}.webp`, rendered.data);
        if (size === 'full') {
          fullMeta = {
            width: rendered.info.width,
            height: rendered.info.height,
            bytes: rendered.data.length,
          };
        }
      }
    } catch {
      throw unprocessable('Could not decode or process the uploaded image.');
    }

    if (!fullMeta) {
      throw unprocessable('Failed to process image dimensions.');
    }

    const row = await this.prisma.media.create({
      data: {
        ownerUserId: actor.id,
        storageKey: storagePrefix,
        mime: 'image/webp',
        bytes: fullMeta.bytes,
        width: fullMeta.width,
        height: fullMeta.height,
        purpose,
        visibility,
        credit: credit?.trim() || null,
      },
    });

    return {
      id: row.id,
      mime: row.mime,
      bytes: row.bytes,
      width: row.width,
      height: row.height,
      purpose: row.purpose,
      visibility: row.visibility,
      credit: row.credit,
      url: `/api/v1/media/${row.id}`,
      createdAt: row.createdAt.toISOString(),
    };
  }

  /**
   * Lost-and-found photos are private to desk staff of the item's destination
   * (security.md section 3): a desk elsewhere, or a photo not yet linked to an
   * item, is refused.
   */
  private async deskCoversLostFoundMedia(userId: string, mediaId: string): Promise<boolean> {
    const link = await this.prisma.lostFoundMedia.findUnique({
      where: { mediaId },
      select: { item: { select: { destinationId: true } } },
    });
    if (!link) return false;
    const assignment = await this.prisma.deskAssignment.findFirst({
      where: { userId, destinationId: link.item.destinationId },
      select: { id: true },
    });
    return assignment !== null;
  }

  /** Complaint photos: desk staff of the complaint's destination (WP-22). */
  private async deskCoversComplaintMedia(userId: string, mediaId: string): Promise<boolean> {
    const link = await this.prisma.complaintMedia.findUnique({
      where: { mediaId },
      select: { complaint: { select: { destinationId: true } } },
    });
    if (!link) return false;
    const assignment = await this.prisma.deskAssignment.findFirst({
      where: { userId, destinationId: link.complaint.destinationId },
      select: { id: true },
    });
    return assignment !== null;
  }

  async getMediaBytes(
    id: string,
    sizeRaw: string | undefined,
    actor: Actor | null,
  ): Promise<{ buffer: Buffer; mime: string; isPublic: boolean }> {
    const size = (
      sizeRaw && MEDIA_SIZES.includes(sizeRaw as MediaSize) ? sizeRaw : 'full'
    ) as MediaSize;

    const media = await this.prisma.media.findUnique({ where: { id } });
    if (!media) {
      throw notFound('Media not found.');
    }

    if (media.visibility === 'PRIVATE') {
      if (!actor) {
        throw unauthenticated('Authentication required for private media.');
      }
      const isOwner = media.ownerUserId === actor.id;
      const isAdmin = actor.role === 'ADMIN';
      const isDeskForLostFound =
        media.purpose === 'LOST_FOUND' &&
        actor.role === 'DESK' &&
        (await this.deskCoversLostFoundMedia(actor.id, media.id));
      const isDeskForComplaint =
        media.purpose === 'COMPLAINT' &&
        actor.role === 'DESK' &&
        (await this.deskCoversComplaintMedia(actor.id, media.id));
      if (!isOwner && !isAdmin && !isDeskForLostFound && !isDeskForComplaint) {
        throw forbidden('You do not have access to this media.');
      }
    }

    const buffer = await this.storage.get(`${media.storageKey}/${size}.webp`);
    if (!buffer) {
      throw notFound('Media file missing from storage.');
    }

    return {
      buffer,
      mime: media.mime,
      isPublic: media.visibility === 'PUBLIC',
    };
  }
}

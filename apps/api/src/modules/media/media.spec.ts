import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../common/auth/actor';
import { LocalMediaStorageAdapter } from './local-media-storage.adapter';
import { MAX_MEDIA_BYTES, MediaService } from './media.service';

describe('MediaService (WP-07)', () => {
  let tmpDir: string;
  let storage: LocalMediaStorageAdapter;
  let service: MediaService;
  const storedRows = new Map<string, any>();

  const mockPrisma = {
    media: {
      create: vi.fn(async ({ data }: any) => {
        const id = '11111111-1111-4111-8111-' + String(storedRows.size + 1).padStart(12, '0');
        const row = { id, ...data, createdAt: new Date() };
        storedRows.set(id, row);
        return row;
      }),
      findUnique: vi.fn(async ({ where }: any) => storedRows.get(where.id) ?? null),
    },
    /** media id -> destination id of the lost-and-found item it is linked to. */
    lostFoundMedia: {
      findUnique: vi.fn(async ({ where }: any) => {
        const destinationId = linkedLostFound.get(where.mediaId);
        return destinationId ? { item: { destinationId } } : null;
      }),
    },
    deskAssignment: {
      findFirst: vi.fn(async ({ where }: any) =>
        deskAssignments.has(`${where.userId}:${where.destinationId}`) ? { id: 'a' } : null,
      ),
    },
  } as any;
  const linkedLostFound = new Map<string, string>();
  const deskAssignments = new Set<string>();

  const ownerActor: Actor = {
    id: '00000000-0000-4000-8000-000000000001',
    username: 'media_owner',
    name: 'Owner',
    email: 'owner@coastline.demo',
    role: 'PROVIDER',
  };

  const otherActor: Actor = {
    id: '00000000-0000-4000-8000-000000000002',
    username: 'media_other',
    name: 'Other',
    email: 'other@coastline.demo',
    role: 'TOURIST',
  };

  const adminActor: Actor = {
    id: '00000000-0000-4000-8000-000000000009',
    username: 'media_admin',
    name: 'Admin',
    email: 'admin@coastline.demo',
    role: 'ADMIN',
  };

  beforeAll(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'coastline-media-'));
    process.env.MEDIA_STORAGE_DIR = tmpDir;
    storage = new LocalMediaStorageAdapter();
    service = new MediaService(mockPrisma, storage);
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true });
    delete process.env.MEDIA_STORAGE_DIR;
  });

  it('rejects non-image payloads even with a .jpg filename', async () => {
    const fakeBuffer = Buffer.from('not-an-image-payload-just-text-bytes');
    await expect(
      service.uploadImage(ownerActor, { buffer: fakeBuffer, originalname: 'fake.jpg' }, 'LISTING'),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('rejects files exceeding 8 MB', async () => {
    const oversized = Buffer.alloc(MAX_MEDIA_BYTES + 10, 0xff);
    await expect(
      service.uploadImage(ownerActor, { buffer: oversized, originalname: 'big.jpg' }, 'LISTING'),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('re-encodes valid JPEG to WebP variants and strips EXIF metadata', async () => {
    const jpegWithExif = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 30, g: 120, b: 180 } },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Copyright: 'Secret GPS/Author' } } })
      .toBuffer();

    const uploaded = await service.uploadImage(
      ownerActor,
      { buffer: jpegWithExif, originalname: 'beach.jpg' },
      'LISTING',
    );

    expect(uploaded.mime).toBe('image/webp');
    expect(uploaded.visibility).toBe('PUBLIC');
    expect(uploaded.width).toBe(800);

    const thumb = await service.getMediaBytes(uploaded.id, 'thumb', null);
    const thumbMeta = await sharp(thumb.buffer).metadata();
    expect(thumbMeta.format).toBe('webp');
    expect(thumbMeta.width).toBe(360);
    expect(thumbMeta.exif).toBeUndefined();
  });

  it('enforces authorization on PRIVATE media (PROVIDER_DOC)', async () => {
    const pngBuffer = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 200, g: 200, b: 200 } },
    })
      .png()
      .toBuffer();

    const uploaded = await service.uploadImage(
      ownerActor,
      { buffer: pngBuffer, originalname: 'nid.png' },
      'PROVIDER_DOC',
    );
    expect(uploaded.visibility).toBe('PRIVATE');

    await expect(service.getMediaBytes(uploaded.id, 'full', null)).rejects.toMatchObject({
      status: 401,
    });
    await expect(service.getMediaBytes(uploaded.id, 'full', otherActor)).rejects.toMatchObject({
      status: 403,
    });

    const ownerRead = await service.getMediaBytes(uploaded.id, 'full', ownerActor);
    expect(ownerRead.isPublic).toBe(false);
    expect(ownerRead.buffer.length).toBeGreaterThan(0);

    const adminRead = await service.getMediaBytes(uploaded.id, 'full', adminActor);
    expect(adminRead.buffer.length).toBeGreaterThan(0);
  });

  it('keeps lost-and-found photos private to desk staff of the item destination', async () => {
    const pngBuffer = await sharp({
      create: { width: 80, height: 80, channels: 3, background: { r: 20, g: 120, b: 200 } },
    })
      .png()
      .toBuffer();
    const tourist: Actor = { ...otherActor, id: '00000000-0000-4000-8000-0000000000b1' };
    const uploaded = await service.uploadImage(
      tourist,
      { buffer: pngBuffer, originalname: 'wallet.png' },
      'LOST_FOUND',
      'PUBLIC',
    );
    // A LOST_FOUND upload is private even when the client asks for PUBLIC.
    expect(uploaded.visibility).toBe('PRIVATE');

    const desk: Actor = { ...otherActor, id: '00000000-0000-4000-8000-0000000000d1', role: 'DESK' };
    const otherDesk: Actor = { ...desk, id: '00000000-0000-4000-8000-0000000000d2' };
    deskAssignments.add(`${desk.id}:dest-a`);
    deskAssignments.add(`${otherDesk.id}:dest-b`);

    // Not yet linked to an item: no desk may read it.
    await expect(service.getMediaBytes(uploaded.id, 'thumb', desk)).rejects.toMatchObject({
      status: 403,
    });

    linkedLostFound.set(uploaded.id, 'dest-a');
    const deskRead = await service.getMediaBytes(uploaded.id, 'thumb', desk);
    expect(deskRead.isPublic).toBe(false);
    await expect(service.getMediaBytes(uploaded.id, 'thumb', otherDesk)).rejects.toMatchObject({
      status: 403,
    });
    await expect(service.getMediaBytes(uploaded.id, 'thumb', otherActor)).rejects.toMatchObject({
      status: 403,
    });
  });
});

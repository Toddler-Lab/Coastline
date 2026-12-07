import { Injectable } from '@nestjs/common';
import { mkdir, readFile, rm, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { MediaStoragePort } from './media-storage.port';

@Injectable()
export class LocalMediaStorageAdapter extends MediaStoragePort {
  private readonly baseDir: string;

  constructor() {
    super();
    this.baseDir = resolve(process.env.MEDIA_STORAGE_DIR || join(process.cwd(), 'uploads'));
  }

  private resolveSafePath(key: string): string {
    const clean = key.replace(/\\/g, '/').replace(/^\/+/, '');
    const target = resolve(this.baseDir, clean);
    if (!target.startsWith(this.baseDir)) {
      throw new Error('Invalid media storage key.');
    }
    return target;
  }

  async put(key: string, data: Buffer): Promise<void> {
    const target = this.resolveSafePath(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      const target = this.resolveSafePath(key);
      return await readFile(target);
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const target = this.resolveSafePath(key);
      await rm(target, { force: true });
    } catch {
      // Ignore missing files on cleanup
    }
  }
}

import { Module } from '@nestjs/common';
import { LocalMediaStorageAdapter } from './local-media-storage.adapter';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { MediaStoragePort } from './media-storage.port';

@Module({
  controllers: [MediaController],
  providers: [
    MediaService,
    { provide: MediaStoragePort, useClass: LocalMediaStorageAdapter },
  ],
  exports: [MediaService, MediaStoragePort],
})
export class MediaModule {}

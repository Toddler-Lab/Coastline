import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { ApiEnvelope, MediaDto } from '@coastline/api-contracts';
import type { Actor } from '../../common/auth/actor';
import { AllowAnonymous } from '../../common/auth/auth.decorators';
import { CurrentActor } from '../../common/auth/current-actor.decorator';
import { MAX_MEDIA_BYTES, MediaService } from './media.service';

@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_MEDIA_BYTES + 1024 },
    }),
  )
  async upload(
    @CurrentActor() actor: Actor,
    @UploadedFile() file: { buffer: Buffer; originalname?: string; size?: number } | undefined,
    @Body('purpose') purpose?: string,
    @Body('visibility') visibility?: string,
    @Body('credit') credit?: string,
  ): Promise<ApiEnvelope<MediaDto>> {
    return {
      data: await this.media.uploadImage(actor, file, purpose, visibility, credit),
    };
  }

  @AllowAnonymous()
  @Get(':id')
  async serve(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('size') size: string | undefined,
    @CurrentActor() actor: Actor | null,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.media.getMediaBytes(id, size, actor);
    res.setHeader('Content-Type', result.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Cache-Control',
      result.isPublic ? 'public, max-age=31536000, immutable' : 'private, no-store',
    );
    res.send(result.buffer);
  }
}

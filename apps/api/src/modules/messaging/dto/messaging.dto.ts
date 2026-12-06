import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  CONVERSATION_SUBJECT_TYPES,
  MESSAGE_MAX_LENGTH,
  type ConversationSubjectType,
} from '@coastline/api-contracts';

export class CreateConversationDto {
  @ApiProperty({ enum: CONVERSATION_SUBJECT_TYPES })
  @IsIn(CONVERSATION_SUBJECT_TYPES)
  subjectType!: ConversationSubjectType;

  @ApiProperty({ description: 'Public reference or UUID of the subject.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  subjectId!: string;

  @ApiPropertyOptional({ description: 'Target provider ID when starting a REQUEST thread.' })
  @IsOptional()
  @IsUUID('4')
  providerId?: string;
}

export class SendMessageDto {
  @ApiProperty({ maxLength: MESSAGE_MAX_LENGTH })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Message cannot be empty.' })
  @MaxLength(MESSAGE_MAX_LENGTH, {
    message: `Message cannot exceed ${MESSAGE_MAX_LENGTH} characters.`,
  })
  body!: string;
}

export class MarkNotificationsReadDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  ids?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  all?: boolean;
}

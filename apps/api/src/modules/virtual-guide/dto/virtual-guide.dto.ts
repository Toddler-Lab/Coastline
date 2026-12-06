import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class VirtualGuideHistoryTurnDto {
  @IsIn(['user', 'assistant'])
  role!: 'user' | 'assistant';

  @IsString()
  @MinLength(1)
  @MaxLength(1500)
  content!: string;
}

export class VirtualGuideChatDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  message!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => VirtualGuideHistoryTurnDto)
  history?: VirtualGuideHistoryTurnDto[];

  @IsOptional()
  @IsString()
  @MaxLength(80)
  destinationSlug?: string | null;

  @IsOptional()
  @IsIn(['en', 'bn'])
  locale?: 'en' | 'bn';
}

import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  LOST_FOUND_CATEGORIES,
  LOST_FOUND_DISPOSALS,
  LOST_FOUND_KINDS,
  LOST_FOUND_LIMITS as L,
  LOST_FOUND_STATUSES,
  type CreateLostFoundReportRequest,
  type DisposeItemRequest,
  type HandoverRequest,
  type LogFoundItemRequest,
  type LostFoundCategory,
  type LostFoundDisposal,
  type LostFoundKind,
  type LostFoundQuestionInput,
  type LostFoundStatus,
  type ReceiveFoundItemRequest,
  type RejectClaimRequest,
  type SubmitClaimRequest,
} from '@coastline/api-contracts';

const SLUG = /^[a-z0-9-]{2,80}$/;
/** Digits, spaces, +, - and parentheses; 6-20 characters. */
const PHONE = /^[+\d][\d\s()-]{5,19}$/;
const REF = /^(LF|CLM)-[A-Z0-9]{4,20}$/i;

export class QuestionInputDto implements LostFoundQuestionInput {
  @IsString()
  @MinLength(3)
  @MaxLength(L.questionMax)
  question!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(L.answerMax)
  answer!: string;
}

class ItemFieldsDto {
  @IsString()
  @Matches(SLUG)
  destination!: string;

  @IsOptional()
  @IsString()
  @Matches(SLUG)
  spot?: string;

  @IsEnum(LOST_FOUND_CATEGORIES)
  category!: LostFoundCategory;

  @IsString()
  @MinLength(3)
  @MaxLength(L.titleMax)
  title!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(L.publicDescriptionMax)
  publicDescription!: string;

  @IsOptional()
  @IsString()
  @MaxLength(L.privateDetailsMax)
  privateDetails?: string;

  @IsISO8601({ strict: true })
  occurredFrom!: string;

  @IsISO8601({ strict: true })
  occurredTo!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(L.maxPhotos)
  @IsUUID('4', { each: true })
  mediaIds?: string[];
}

export class CreateLostFoundReportDto
  extends ItemFieldsDto
  implements CreateLostFoundReportRequest
{
  @IsEnum(LOST_FOUND_KINDS)
  kind!: LostFoundKind;

  @IsOptional()
  @IsString()
  @Matches(PHONE)
  contactPhone?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(L.minQuestions)
  @ArrayMaxSize(L.maxQuestions)
  @ValidateNested({ each: true })
  @Type(() => QuestionInputDto)
  questions?: QuestionInputDto[];
}

export class LogFoundItemDto extends ItemFieldsDto implements LogFoundItemRequest {
  @IsString()
  @MinLength(2)
  @MaxLength(L.storageLocationMax)
  storageLocation!: string;

  @IsArray()
  @ArrayMinSize(L.minQuestions)
  @ArrayMaxSize(L.maxQuestions)
  @ValidateNested({ each: true })
  @Type(() => QuestionInputDto)
  questions!: QuestionInputDto[];
}

export class ReceiveFoundItemDto implements ReceiveFoundItemRequest {
  @IsString()
  @MinLength(2)
  @MaxLength(L.storageLocationMax)
  storageLocation!: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(L.minQuestions)
  @ArrayMaxSize(L.maxQuestions)
  @ValidateNested({ each: true })
  @Type(() => QuestionInputDto)
  questions?: QuestionInputDto[];
}

export class SubmitClaimDto implements SubmitClaimRequest {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(L.maxQuestions)
  @IsString({ each: true })
  @MaxLength(L.answerMax, { each: true })
  answers!: string[];

  @IsISO8601({ strict: true })
  pickupAt!: string;

  @IsOptional()
  @IsString()
  @Matches(PHONE)
  contactPhone?: string;

  @IsOptional()
  @IsString()
  @Matches(REF)
  lostItemRef?: string;
}

export class RejectClaimDto implements RejectClaimRequest {
  @IsString()
  @MinLength(3)
  @MaxLength(L.noteMax)
  reason!: string;
}

export class HandoverDto implements HandoverRequest {
  @IsBoolean()
  @Equals(true, { message: 'Check the claimant’s photo ID before handing over.' })
  idChecked!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(L.noteMax)
  note?: string;
}

export class DisposeItemDto implements DisposeItemRequest {
  @IsEnum(LOST_FOUND_DISPOSALS)
  method!: LostFoundDisposal;

  @IsOptional()
  @IsString()
  @MaxLength(L.noteMax)
  note?: string;
}

export class BoardQueryDto {
  @IsOptional()
  @IsString()
  @Matches(SLUG)
  destination?: string;

  @IsOptional()
  @IsString()
  @Matches(SLUG)
  spot?: string;

  @IsOptional()
  @IsEnum(LOST_FOUND_CATEGORIES)
  category?: LostFoundCategory;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

export class StaffListQueryDto {
  @IsOptional()
  @IsEnum(LOST_FOUND_KINDS)
  kind?: LostFoundKind;

  @IsOptional()
  @IsEnum(LOST_FOUND_STATUSES)
  status?: LostFoundStatus;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;
}

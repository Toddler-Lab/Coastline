import {
  SPOT_PLACE_ID_PATTERN,
  VIRTUAL_GUIDE_ROUTE_GEOMETRY,
  type VirtualGuideRouteGeometry,
} from '@coastline/api-contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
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

export class VirtualGuideRouteContextDto {
  @IsArray()
  @ArrayMaxSize(12)
  @Matches(SPOT_PLACE_ID_PATTERN, { each: true })
  placeIds!: string[];

  @IsInt()
  @Min(0)
  @Max(12)
  unlistedPointCount!: number;

  @IsIn(VIRTUAL_GUIDE_ROUTE_GEOMETRY)
  geometry!: VirtualGuideRouteGeometry;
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

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => VirtualGuideRouteContextDto)
  route?: VirtualGuideRouteContextDto | null;
}

import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  TOUR_CANDIDATE_KINDS,
  TOUR_PLACE_SOURCES,
  TOUR_STOP_CATEGORIES,
  type TourCandidateKind,
  type TourPlaceSource,
  type TourStopCategory,
} from '@coastline/api-contracts';
import { BANGLADESH_BOUNDS } from '../geo-utils';

export class GeocodeQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;
}

export class TourPlacePointDto {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  nameBn?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subtitle?: string | null;

  @IsNumber()
  @Min(BANGLADESH_BOUNDS.minLat)
  @Max(BANGLADESH_BOUNDS.maxLat)
  latitude!: number;

  @IsNumber()
  @Min(BANGLADESH_BOUNDS.minLon)
  @Max(BANGLADESH_BOUNDS.maxLon)
  longitude!: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  placeRef?: string | null;

  @IsIn(TOUR_PLACE_SOURCES)
  source!: TourPlaceSource;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  listingPublicId?: string | null;
}

export class TourCheckpointInputDto {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  id!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  nameBn?: string | null;

  @IsEnum(TOUR_STOP_CATEGORIES)
  category!: TourStopCategory;

  @IsIn(TOUR_CANDIDATE_KINDS)
  kind!: TourCandidateKind;

  @IsNumber()
  @Min(BANGLADESH_BOUNDS.minLat)
  @Max(BANGLADESH_BOUNDS.maxLat)
  latitude!: number;

  @IsNumber()
  @Min(BANGLADESH_BOUNDS.minLon)
  @Max(BANGLADESH_BOUNDS.maxLon)
  longitude!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  sourceName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  attribution?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  listingPublicId?: string | null;
}

export class GeoJsonLineStringDto {
  @IsIn(['LineString'])
  type!: 'LineString';

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(5000)
  coordinates!: [number, number][];
}

export class ComputeTourRouteDto {
  @IsOptional() @IsInt() @Min(30) @Max(1440) availableMinutes?: number;
  @IsOptional() @IsInt() @Min(5) @Max(240) visitMinutes?: number;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsIn(TOUR_STOP_CATEGORIES, { each: true })
  interests?: TourStopCategory[];

  @ValidateNested()
  @Type(() => TourPlacePointDto)
  origin!: TourPlacePointDto;

  @ValidateNested()
  @Type(() => TourPlacePointDto)
  destination!: TourPlacePointDto;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => TourCheckpointInputDto)
  checkpoints?: TourCheckpointInputDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsEnum(TOUR_STOP_CATEGORIES, { each: true })
  categories?: TourStopCategory[];

  @IsOptional()
  @IsInt()
  @Min(200)
  @Max(5000)
  corridorMeters?: number;
}

export class CreateSharedTourRouteDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @ValidateNested()
  @Type(() => TourPlacePointDto)
  origin!: TourPlacePointDto;

  @ValidateNested()
  @Type(() => TourPlacePointDto)
  destination!: TourPlacePointDto;

  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => TourCheckpointInputDto)
  checkpoints!: TourCheckpointInputDto[];

  @ValidateNested()
  @Type(() => GeoJsonLineStringDto)
  geometry!: GeoJsonLineStringDto;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  geometrySource!: string;

  @IsBoolean()
  isDemoGeometry!: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  distanceMeters?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  durationSeconds?: number | null;
}

export class UpdateTourRouteTitleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;
}

import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  RIDE_PRICE_UNITS,
  VEHICLE_TYPES,
  type PaymentMethodInput,
  type RidePriceUnit,
  type VehicleType,
} from '@coastline/api-contracts';

export class CreateRideQuoteRequestDto {
  @IsString()
  @MinLength(2)
  destinationSlug!: string;

  @IsEnum(VEHICLE_TYPES)
  vehicleType!: VehicleType;

  @IsOptional()
  @IsBoolean()
  withDriver?: boolean;

  @IsString()
  @MinLength(8)
  rideDate!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(60)
  timeWindow!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  pickupPoint!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  dropoffPoint!: string;

  @IsInt()
  @Min(1)
  @Max(30)
  passengerCount!: number;

  @IsEnum(RIDE_PRICE_UNITS)
  priceUnit!: RidePriceUnit;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(72)
  estimatedHours?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  budgetMinor?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsUUID()
  tourRouteId?: string;
}

export class AttachRideRouteDto {
  @IsUUID()
  tourRouteId!: string;
}

export class SubmitRideBidDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  vehicleLabel!: string;

  @IsEnum(RIDE_PRICE_UNITS)
  priceUnit!: RidePriceUnit;

  @IsInt()
  @Min(100)
  unitPriceMinor!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(72)
  includedHours?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  extraHourPriceMinor?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}

export class CounterRideBidDto {
  @IsInt()
  @Min(100)
  proposedUnitPriceMinor!: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  message?: string;
}

export class RespondRideCounterDto {
  @IsEnum(['ACCEPTED', 'DECLINED'])
  decision!: 'ACCEPTED' | 'DECLINED';
}

export class PayRideDto {
  @IsOptional()
  @IsString()
  paymentMethod?: PaymentMethodInput;
}

export class CompleteRideJobDto {
  @IsInt()
  @Min(1)
  @Max(72)
  actualHours!: number;
}

export class CreateRideVehicleOfferDto {
  @IsOptional()
  @IsString()
  providerId?: string;

  @IsString()
  @MinLength(2)
  packageSlug!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  packageTitle!: string;

  @IsEnum(VEHICLE_TYPES)
  vehicleType!: VehicleType;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  vehicleModel!: string;

  @IsOptional()
  @IsBoolean()
  withDriver?: boolean;

  @IsString()
  @MinLength(2)
  destinationSlug!: string;

  @IsInt()
  @Min(100)
  listedFareMinor!: number;

  @IsInt()
  @Min(100)
  offeredFareMinor!: number;

  @IsString()
  @MinLength(8)
  rideDate!: string;

  @IsString()
  @MinLength(3)
  pickupTime!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  pickupPoint!: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  message?: string;
}

export class RespondVehicleOfferDto {
  @IsEnum(['ACCEPTED', 'COUNTERED', 'DECLINED'])
  decision!: 'ACCEPTED' | 'COUNTERED' | 'DECLINED';

  @IsOptional()
  @IsInt()
  @Min(100)
  counterFareMinor?: number;
}

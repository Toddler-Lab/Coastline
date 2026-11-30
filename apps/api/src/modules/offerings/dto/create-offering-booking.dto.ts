import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateOfferingBookingDto {
  @IsUUID()
  listingId!: string;

  @IsUUID()
  offeringId!: string;

  @IsOptional()
  @IsUUID()
  slotId?: string;

  @IsInt()
  @Min(1)
  @Max(50)
  quantity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class PayOfferingBookingDto {
  @IsOptional()
  @IsString()
  method?: 'BKASH' | 'NAGAD' | 'CARD';
}

export class CancelOfferingBookingDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

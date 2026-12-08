import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { VEHICLE_TYPES, RIDE_PRICE_UNITS, type RidePackageDto } from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { BookRidePackageDto } from './dto/rides.dto';
import { computeRideEstimatedTotal } from './rides.pricing';
const include = {
  provider: { select: { id: true, name: true, ratingAvg: true, ratingCount: true } },
  destination: { select: { slug: true, name: true } },
  spot: { select: { name: true } },
  media: { orderBy: { sortOrder: 'asc' as const }, take: 1 },
};
type Row = Prisma.ListingGetPayload<{ include: typeof include }>;
export interface RidePackageSnapshot extends RidePackageDto {
  cancellationPolicy: Prisma.JsonValue;
  passengerCount: number;
  estimatedHours: number;
  listedTotalMinor: number;
  selectedWithDriver: boolean;
}
@Injectable()
export class RidePackagesService {
  constructor(private readonly prisma: PrismaService) {}
  private where(): Prisma.ListingWhereInput {
    return {
      type: 'RIDE',
      status: 'ACTIVE',
      destination: { isActive: true },
      provider: {
        status: 'APPROVED',
        serviceTypes: { some: { listingType: 'RIDE', status: 'APPROVED' } },
      },
      OR: [{ spotId: null }, { spot: { isActive: true } }],
      attributes: { path: ['ridePackage'], equals: true },
    };
  }
  async list(destination?: string): Promise<RidePackageDto[]> {
    const rows = await this.prisma.listing.findMany({
      where: {
        ...this.where(),
        ...(destination ? { destination: { isActive: true, slug: destination } } : {}),
      },
      include,
      orderBy: { title: 'asc' },
      take: 100,
    });
    return rows.map((r) => this.map(r)).filter((p): p is RidePackageDto => p !== null);
  }
  async get(slug: string): Promise<RidePackageDto> {
    const row = await this.prisma.listing.findFirst({ where: { ...this.where(), slug }, include });
    const pkg = row ? this.map(row) : null;
    if (!pkg) throw new NotFoundException('Ride package is unavailable.');
    return pkg;
  }
  private map(row: Row): RidePackageDto | null {
    const a = (row.attributes ?? {}) as Record<string, unknown>;
    const int = (key: string, min: number, max: number) =>
      typeof a[key] === 'number' &&
      Number.isInteger(a[key]) &&
      (a[key] as number) >= min &&
      (a[key] as number) <= max;
    if (
      !VEHICLE_TYPES.includes(a.vehicleType as never) ||
      !RIDE_PRICE_UNITS.includes(a.priceUnit as never) ||
      !int('seats', 1, 60) ||
      !int('includedHours', 1, 24) ||
      !int('extraHourRateMinor', 0, 100000000) ||
      row.fromPriceMinor < 100 ||
      row.fromPriceMinor > 100000000 ||
      row.currency !== 'BDT'
    )
      return null;
    for (const key of ['vehicleModel', 'routeOrigin', 'routeDestination'])
      if (
        typeof a[key] !== 'string' ||
        !(a[key] as string).trim() ||
        (a[key] as string).length > 160
      )
        return null;
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      titleBn: row.titleBn ?? row.title,
      destinationSlug: row.destination.slug,
      destinationName: row.destination.name,
      spotName: row.spot?.name ?? '',
      providerId: row.providerId,
      providerName: row.provider.name,
      currency: row.currency,
      vehicleType: a.vehicleType as RidePackageDto['vehicleType'],
      vehicleModel: a.vehicleModel as string,
      withDriver: a.withDriver === true,
      selfDriveAvailable: a.selfDriveAvailable === true,
      driverAvailable: a.driverAvailable === true || a.withDriver === true,
      acIncluded: a.acIncluded === true,
      seats: a.seats as number,
      luggageInfo: typeof a.luggageInfo === 'string' ? a.luggageInfo : '',
      priceUnit: a.priceUnit as RidePackageDto['priceUnit'],
      fareMinor: row.fromPriceMinor,
      includedHours: a.includedHours as number,
      extraHourRateMinor: a.extraHourRateMinor as number,
      routeOrigin: a.routeOrigin as string,
      routeDestination: a.routeDestination as string,
      durationLabel: typeof a.durationLabel === 'string' ? a.durationLabel : '',
      rating: row.provider.ratingAvg,
      reviewCount: row.provider.ratingCount,
      image: row.media[0]?.url ?? '/media/places/bd_cinematic_poster.webp',
      highlights: Array.isArray(a.highlights)
        ? a.highlights.filter((v): v is string => typeof v === 'string').slice(0, 10)
        : [],
      safetyNote: typeof a.safetyNote === 'string' ? a.safetyNote : '',
    };
  }
  async snapshot(slug: string, input: BookRidePackageDto): Promise<RidePackageSnapshot> {
    const pkg = await this.get(slug),
      passengerCount = input.passengerCount ?? 1,
      estimatedHours = input.estimatedHours ?? pkg.includedHours,
      selectedWithDriver = input.withDriver ?? pkg.withDriver;
    if (passengerCount > pkg.seats)
      throw new BadRequestException('Passenger count exceeds this package capacity.');
    if (
      (selectedWithDriver && !pkg.driverAvailable) ||
      (!selectedWithDriver && !pkg.selfDriveAvailable)
    )
      throw new BadRequestException('This driver option is unavailable.');
    if (
      !Number.isFinite(Date.parse(`${input.rideDate}T${input.pickupTime}:00+06:00`)) ||
      Date.parse(`${input.rideDate}T${input.pickupTime}:00+06:00`) <= Date.now()
    )
      throw new BadRequestException('Choose a future pickup time in Asia/Dhaka.');
    const listedTotalMinor = computeRideEstimatedTotal(
      pkg.priceUnit,
      pkg.fareMinor,
      pkg.includedHours,
      pkg.extraHourRateMinor,
      estimatedHours,
      passengerCount,
    );
    if (!Number.isSafeInteger(listedTotalMinor) || listedTotalMinor > 2147483647)
      throw new BadRequestException('The ride total exceeds the supported limit.');
    const policy = await this.prisma.listing.findUniqueOrThrow({
      where: { id: pkg.id },
      select: { cancellationPolicy: true },
    });
    return {
      ...pkg,
      cancellationPolicy: policy.cancellationPolicy,
      passengerCount,
      estimatedHours,
      listedTotalMinor,
      selectedWithDriver,
    };
  }
}

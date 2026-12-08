import type { SharedTourRouteSummaryDto } from '@coastline/api-contracts';

export type VehicleType = 'BIKE' | 'TOMTOM_CNG' | 'CAR' | 'MICROBUS' | 'JEEP';

export type RidePriceUnit = 'PER_TRIP' | 'PER_HOUR' | 'FULL_DAY' | 'PER_SEAT';

export type RideJobStatus =
  'PENDING_DEPOSIT' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'SETTLED' | 'CANCELLED';

export type RideRequestStatus = 'OPEN' | 'ACCEPTED' | 'CLOSED';
export type RideBidStatus = 'ACTIVE' | 'ACCEPTED' | 'WITHDRAWN' | 'DECLINED';
export type RideCounterStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export type TouristOfferStatus = 'PENDING' | 'ACCEPTED' | 'COUNTERED' | 'DECLINED';

export interface TouristVehicleOffer {
  id: string;
  publicRef: string;
  packageId: string;
  packageTitle: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  providerName: string;
  destinationName: string;
  listedFareMinor: number;
  offeredFareMinor: number;
  counterFareMinor: number | null;
  rideDate: string;
  pickupTime: string;
  pickupPoint: string;
  message: string;
  status: TouristOfferStatus;
}

export interface VehicleClassMeta {
  type: VehicleType;
  label: string;
  labelBn: string;
  examples: string;
  seatsLabel: string;
  maxSeats: number;
  supportsSelfDrive: boolean;
  startingMinor: number;
  startingUnitLabel: string;
}

export const VEHICLE_CLASSES: VehicleClassMeta[] = [
  {
    type: 'BIKE',
    label: 'Bike / Scooter',
    labelBn: 'বাইক ও স্কুটার',
    examples: '150cc–160cc Street / Scooter',
    seatsLabel: '1–2 riders',
    maxSeats: 2,
    supportsSelfDrive: true,
    startingMinor: 35000,
    startingUnitLabel: 'per hour',
  },
  {
    type: 'TOMTOM_CNG',
    label: 'TomTom / CNG',
    labelBn: 'টমটম ও সিএনজি',
    examples: 'Battery TomTom / 3-Wheeler CNG',
    seatsLabel: '3–5 seats',
    maxSeats: 5,
    supportsSelfDrive: false,
    startingMinor: 25000,
    startingUnitLabel: 'per hour',
  },
  {
    type: 'CAR',
    label: 'Sedan Car',
    labelBn: 'প্রাইভেট কার',
    examples: 'Toyota Axio / Allion / Premio (AC)',
    seatsLabel: '4 seats',
    maxSeats: 4,
    supportsSelfDrive: false,
    startingMinor: 180000,
    startingUnitLabel: 'per trip',
  },
  {
    type: 'MICROBUS',
    label: 'Noah / Hiace',
    labelBn: 'নোয়াহ / হাইএস মাইক্রোবাস',
    examples: 'Toyota Noah / Hiace Super GL (AC)',
    seatsLabel: '7–12 seats',
    maxSeats: 12,
    supportsSelfDrive: false,
    startingMinor: 550000,
    startingUnitLabel: 'full day',
  },
  {
    type: 'JEEP',
    label: 'Chander Gari / Jeep',
    labelBn: 'চাঁদের গাড়ি / জিপ',
    examples: '4x4 Open-Air Coastal & Hill Jeep',
    seatsLabel: '6–10 seats',
    maxSeats: 10,
    supportsSelfDrive: false,
    startingMinor: 180000,
    startingUnitLabel: 'per seat',
  },
];

export const VEHICLE_META_MAP: Record<VehicleType, VehicleClassMeta> = Object.fromEntries(
  VEHICLE_CLASSES.map((v) => [v.type, v]),
) as Record<VehicleType, VehicleClassMeta>;

export const PRICE_UNIT_LABELS: Record<RidePriceUnit, string> = {
  PER_TRIP: 'Per Trip',
  PER_HOUR: 'Per Hour',
  FULL_DAY: 'Full Day',
  PER_SEAT: 'Per Seat',
};

export interface RidePackage {
  id: string;
  slug: string;
  title: string;
  titleBn: string;
  destinationSlug: 'coxs-bazar' | 'sylhet' | 'rangamati';
  destinationName: string;
  spotName: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  withDriver: boolean;
  selfDriveAvailable: boolean;
  acIncluded: boolean;
  seats: number;
  luggageInfo: string;
  priceUnit: RidePriceUnit;
  fareMinor: number;
  includedHours: number;
  extraHourRateMinor: number;
  routeOrigin: string;
  routeDestination: string;
  durationLabel: string;
  providerName: string;
  rating: number;
  reviewCount: number;
  image: string;
  highlights: string[];
  safetyNote: string;
}

export const RIDE_PACKAGES: RidePackage[] = [
  {
    id: 'ride-pkg-1',
    slug: 'coxs-coastal-bike-hire',
    title: 'Coastal 155cc Bike Hire — Laboni to Inani',
    titleBn: 'মেরিন ড্রাইভ বাইক ভাড়া',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotName: 'Laboni Beach',
    vehicleType: 'BIKE',
    vehicleModel: 'Yamaha FZ-S V3 / Honda Hornet 160',
    withDriver: false,
    selfDriveAvailable: true,
    acIncluded: false,
    seats: 2,
    luggageInfo: 'Helmet + phone mount',
    priceUnit: 'PER_HOUR',
    fareMinor: 35000,
    includedHours: 2,
    extraHourRateMinor: 30000,
    routeOrigin: 'Laboni / Kolatoli Point',
    routeDestination: 'Marine Drive & Himchhari',
    durationLabel: '2 hrs min (flexible)',
    providerName: 'Bay Moto Rentals',
    rating: 4.8,
    reviewCount: 64,
    image: '/media/places/coxs_himchari_coast.webp',
    highlights: [
      '2 DOT-certified helmets & phone mount included',
      'Self-drive with NID/Passport deposit or hire with rider',
      'Full tank handover at Laboni or Sugandha point',
    ],
    safetyNote:
      'Valid motorcycle license required for self-drive; helmets mandatory on Marine Drive.',
  },
  {
    id: 'ride-pkg-2',
    slug: 'coxs-tomtom-beach-hop',
    title: 'Private Battery TomTom — Beach Point Hop',
    titleBn: 'প্রাইভেট টমটম বিচ হপ',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotName: 'Sugandha Point',
    vehicleType: 'TOMTOM_CNG',
    vehicleModel: 'Covered 5-Seat Electric TomTom',
    withDriver: true,
    selfDriveAvailable: false,
    acIncluded: false,
    seats: 5,
    luggageInfo: 'Small backpacks & beach bags',
    priceUnit: 'PER_HOUR',
    fareMinor: 25000,
    includedHours: 2,
    extraHourRateMinor: 22000,
    routeOrigin: 'Kolatoli / Sugandha',
    routeDestination: 'Laboni, Burmese Market & Radiant Fish World',
    durationLabel: 'Hourly charter',
    providerName: 'Cox Coast Shuttle',
    rating: 4.7,
    reviewCount: 112,
    image: '/media/places/coxs_sugandha.webp',
    highlights: [
      'Fixed hourly rate — zero street haggling',
      'Rain-curtain canopy & USB charging port',
      'Local driver waits at each stop',
    ],
    safetyNote:
      'TomToms operate within town & beach road zones; not permitted on Marine Drive highway.',
  },
  {
    id: 'ride-pkg-3',
    slug: 'coxs-sedan-marine-drive-day',
    title: 'AC Sedan Car — Full-Day Marine Drive & Teknaf',
    titleBn: 'এসি সেডান কার — মেরিন ড্রাইভ',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotName: 'Inani Beach',
    vehicleType: 'CAR',
    vehicleModel: 'Toyota Axio / Premio (AC)',
    withDriver: true,
    selfDriveAvailable: false,
    acIncluded: true,
    seats: 4,
    luggageInfo: '3 medium suitcases',
    priceUnit: 'FULL_DAY',
    fareMinor: 420000,
    includedHours: 10,
    extraHourRateMinor: 45000,
    routeOrigin: "Cox's Bazar Hotel Zone",
    routeDestination: 'Himchhari, Inani, Patuartek & Teknaf',
    durationLabel: '10 hrs full day',
    providerName: 'SeaBreeze Fleet BD',
    rating: 4.9,
    reviewCount: 89,
    image: '/media/places/coxs_inani.webp',
    highlights: [
      'Doorstep hotel pickup & drop-off included',
      'Fuel, bridge tolls, and parking fees covered',
      'Chilled AC cabin with experienced coastal driver',
    ],
    safetyNote:
      'Seatbelts on all 4 seats; 10-hour window ends by 22:00 BST unless overtime is agreed.',
  },
  {
    id: 'ride-pkg-4',
    slug: 'coxs-hiace-group-charter',
    title: 'Toyota Hiace Super GL (12-Seat) — Group Charter',
    titleBn: 'টয়োটা হাইএস ১২ সিট — গ্রুপ চার্টার',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotName: 'Kolatoli Beach',
    vehicleType: 'MICROBUS',
    vehicleModel: 'Toyota Hiace Super GL (Dual AC)',
    withDriver: true,
    selfDriveAvailable: false,
    acIncluded: true,
    seats: 12,
    luggageInfo: '10–12 cabin bags + rear rack',
    priceUnit: 'FULL_DAY',
    fareMinor: 680000,
    includedHours: 10,
    extraHourRateMinor: 65000,
    routeOrigin: "Cox's Bazar Airport / Kolatoli",
    routeDestination: 'Marine Drive, Ramu & Moheshkhali Jetty',
    durationLabel: '10 hrs full day',
    providerName: 'Coastal Caravan BD',
    rating: 4.9,
    reviewCount: 54,
    image: '/media/places/coxs_himchari_aerial.webp',
    highlights: [
      'Dual-zone AC for up to 12 family/group passengers',
      'Airport/bus counter meet-and-greet option',
      'Transparent overtime rate (Tk 650/hr after 10 hrs)',
    ],
    safetyNote: 'Driver rest break included on trips exceeding 6 hours.',
  },
  {
    id: 'ride-pkg-5',
    slug: 'marine-drive-sunset-jeep',
    title: 'Marine Drive Open-Air Sunset Jeep',
    titleBn: 'মেরিন ড্রাইভ সানসেট জিপ',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    spotName: 'Laboni Beach',
    vehicleType: 'JEEP',
    vehicleModel: 'Open-Top 4x4 Coastal Jeep',
    withDriver: true,
    selfDriveAvailable: false,
    acIncluded: false,
    seats: 6,
    luggageInfo: 'Daypacks only',
    priceUnit: 'PER_SEAT',
    fareMinor: 180000,
    includedHours: 3.5,
    extraHourRateMinor: 50000,
    routeOrigin: 'Laboni & Sugandha Point',
    routeDestination: 'Himchhari Cliffs & Inani Coral Stones',
    durationLabel: '3.5 hrs golden hour',
    providerName: 'Marine Drive Riders Co.',
    rating: 4.8,
    reviewCount: 98,
    image: '/media/places/coxs_laboni.webp',
    highlights: [
      '3 scenic photo stops along Marine Drive',
      'Fixed per-seat fare with guaranteed window/open view',
      'Fuel & tolls included',
    ],
    safetyNote: 'Seats have lap belts; bring a light windbreaker for the return ride after sunset.',
  },
  {
    id: 'ride-pkg-6',
    slug: 'sylhet-cng-ratargul-jaflong',
    title: 'Private CNG — Sylhet Town to Ratargul & Tea Estates',
    titleBn: 'সিলেট সিএনজি — রাতারগুল ও চা বাগান',
    destinationSlug: 'sylhet',
    destinationName: 'Sylhet',
    spotName: 'Ratargul Swamp Forest',
    vehicleType: 'TOMTOM_CNG',
    vehicleModel: 'Bajaj RE CNG (Rain-Shielded)',
    withDriver: true,
    selfDriveAvailable: false,
    acIncluded: false,
    seats: 3,
    luggageInfo: '3 daypacks',
    priceUnit: 'PER_TRIP',
    fareMinor: 140000,
    includedHours: 5,
    extraHourRateMinor: 25000,
    routeOrigin: 'Zindabazar / Amberkhana',
    routeDestination: 'Malnicherra Tea Estate & Ratargul Ghat',
    durationLabel: '5 hrs round trip',
    providerName: 'Surma Valley Wheels',
    rating: 4.7,
    reviewCount: 41,
    image: '/media/places/sylhet_ratargul_boats.webp',
    highlights: [
      'Round-trip wait time at Ratargul boat ghat included',
      'Rain-shield curtains for sudden Sylhet showers',
      'Photo stop at Lakkatura / Malnicherra tea gardens',
    ],
    safetyNote: 'Ghat boat tickets are separate; driver waits at the designated parking zone.',
  },
  {
    id: 'ride-pkg-7',
    slug: 'sylhet-noah-jaflong-bichanakandi',
    title: 'Toyota Noah 7-Seater — Jaflong & Sada Pathor',
    titleBn: 'টয়োটা নোয়াহ — জাফলং ও সাদাপাথর',
    destinationSlug: 'sylhet',
    destinationName: 'Sylhet',
    spotName: 'Jaflong',
    vehicleType: 'MICROBUS',
    vehicleModel: 'Toyota Noah X-Edition (AC)',
    withDriver: true,
    selfDriveAvailable: false,
    acIncluded: true,
    seats: 7,
    luggageInfo: '6 suitcases',
    priceUnit: 'FULL_DAY',
    fareMinor: 550000,
    includedHours: 10,
    extraHourRateMinor: 55000,
    routeOrigin: 'Sylhet City / Osmani Airport',
    routeDestination: 'Bholaganj Sada Pathor & Jaflong Zero Point',
    durationLabel: '10 hrs full day',
    providerName: 'Sylhet Horizon Travels',
    rating: 4.8,
    reviewCount: 73,
    image: '/media/places/sylhet_jaflong.webp',
    highlights: [
      'Spacious 7-seat family cabin with rear AC vents',
      'Includes highway tolls & parking at Bholaganj',
      'Experienced highway & hill-edge driver',
    ],
    safetyNote: 'Boat crossing fees at Sada Pathor are paid directly at the ghat.',
  },
  {
    id: 'ride-pkg-8',
    slug: 'rangamati-sajek-chander-gari',
    title: 'Sajek Valley Sunrise Chander Gari 4x4',
    titleBn: 'সাজেক ভ্যালি চাঁদের গাড়ি',
    destinationSlug: 'rangamati',
    destinationName: 'Rangamati',
    spotName: 'Sajek Valley',
    vehicleType: 'JEEP',
    vehicleModel: 'Classic 4x4 Chander Gari',
    withDriver: true,
    selfDriveAvailable: false,
    acIncluded: false,
    seats: 10,
    luggageInfo: 'Roof-rack secured bags',
    priceUnit: 'PER_SEAT',
    fareMinor: 320000,
    includedHours: 8,
    extraHourRateMinor: 40000,
    routeOrigin: 'Khagrachhari / Dighinala',
    routeDestination: 'Ruilui Para & Konglak Cloud Viewpoint',
    durationLabel: '8 hrs convoy trip',
    providerName: 'Hilltrack Chander Gari',
    rating: 4.9,
    reviewCount: 131,
    image: '/media/places/rangamati_sajek.webp',
    highlights: [
      'Convoy-timed departure for sunrise above the clouds',
      'Experienced hill-track 4x4 driver',
      'Hill permit & checkpost coordination included',
    ],
    safetyNote: 'Follows official Baghaichhari army escort convoy schedule; carry NID/Passport.',
  },
];

export interface RideBidCounter {
  id: string;
  proposedUnitPriceMinor: number;
  proposedTotalMinor: number;
  message: string;
  status: RideCounterStatus;
}

export interface RideBid {
  id: string;
  providerId: string;
  providerName: string;
  providerRating: number;
  completedTrips: number;
  vehicleType: VehicleType;
  vehicleLabel: string;
  withDriver: boolean;
  priceUnit: RidePriceUnit;
  unitPriceMinor: number;
  includedHours: number;
  extraHourPriceMinor: number;
  estimatedTotalMinor: number;
  message: string;
  status: RideBidStatus;
  counter: RideBidCounter | null;
}

export interface RideQuoteRequest {
  id: string;
  publicRef: string;
  destinationSlug: 'coxs-bazar' | 'sylhet' | 'rangamati';
  destinationName: string;
  vehicleType: VehicleType;
  withDriver: boolean;
  rideDate: string;
  timeWindow: string;
  pickupPoint: string;
  dropoffPoint: string;
  passengerCount: number;
  priceUnit: RidePriceUnit;
  estimatedHours: number;
  budgetMinor: number | null;
  notes: string;
  bidsCloseLabel: string;
  status: RideRequestStatus;
  bids: RideBid[];
  tourRoute?: SharedTourRouteSummaryDto | null;
}

export interface RideJob {
  id: string;
  publicRef: string;
  requestRef: string;
  providerName: string;
  destinationName: string;
  vehicleType: VehicleType;
  vehicleLabel: string;
  withDriver: boolean;
  pickupPoint: string;
  dropoffPoint: string;
  rideDate: string;
  timeWindow: string;
  passengerCount: number;
  priceUnit: RidePriceUnit;
  unitPriceMinor: number;
  includedHours: number;
  extraHourPriceMinor: number;
  estimatedTotalMinor: number;
  depositMinor: number;
  actualHours: number | null;
  finalTotalMinor: number | null;
  balanceMinor: number | null;
  status: RideJobStatus;
  tourRoute?: SharedTourRouteSummaryDto | null;
}

export const INITIAL_RIDE_REQUESTS: RideQuoteRequest[] = [
  {
    id: 'rreq-1',
    publicRef: 'RREQ-84A2F1',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    vehicleType: 'MICROBUS',
    withDriver: true,
    rideDate: '2026-12-05',
    timeWindow: '08:30 – 18:30',
    pickupPoint: 'Kolatoli Seagull Hotel Gate',
    dropoffPoint: 'Inani + Patuartek + Teknaf Zero Point (Round Trip)',
    passengerCount: 9,
    priceUnit: 'FULL_DAY',
    estimatedHours: 10,
    budgetMinor: 650000,
    notes: 'Family group with 2 elderly parents; need clean dual-AC Hiace with luggage space.',
    bidsCloseLabel: 'Closes in 6 hrs',
    status: 'OPEN',
    bids: [
      {
        id: 'rbid-101',
        providerId: 'prov-caravan',
        providerName: 'Coastal Caravan BD',
        providerRating: 4.9,
        completedTrips: 142,
        vehicleType: 'MICROBUS',
        vehicleLabel: '2022 Toyota Hiace Super GL (12-Seat, Dual AC)',
        withDriver: true,
        priceUnit: 'FULL_DAY',
        unitPriceMinor: 640000,
        includedHours: 10,
        extraHourPriceMinor: 60000,
        estimatedTotalMinor: 640000,
        message: 'Fuel, tolls, and hotel gate pickup included. Driver speaks English & Bangla.',
        status: 'ACTIVE',
        counter: null,
      },
      {
        id: 'rbid-102',
        providerId: 'prov-seabreeze',
        providerName: 'SeaBreeze Fleet BD',
        providerRating: 4.8,
        completedTrips: 96,
        vehicleType: 'MICROBUS',
        vehicleLabel: 'Toyota Hiace GL (11-Seat, AC)',
        withDriver: true,
        priceUnit: 'FULL_DAY',
        unitPriceMinor: 690000,
        includedHours: 10,
        extraHourPriceMinor: 55000,
        estimatedTotalMinor: 690000,
        message: 'Includes chilled water bottles and flexible Teknaf stopover.',
        status: 'ACTIVE',
        counter: {
          id: 'rcnt-1',
          proposedUnitPriceMinor: 620000,
          proposedTotalMinor: 620000,
          message: 'Can we lock Tk 6,200 for the 10-hour round trip?',
          status: 'PENDING',
        },
      },
    ],
  },
];

export const INITIAL_TOURIST_OFFERS: TouristVehicleOffer[] = [
  {
    id: 'toffer-1',
    publicRef: 'OFFR-52E8A1',
    packageId: 'ride-pkg-3',
    packageTitle: 'AC Sedan Car — Full-Day Marine Drive & Teknaf',
    vehicleType: 'CAR',
    vehicleModel: 'Toyota Axio / Premio (AC)',
    providerName: 'SeaBreeze Fleet BD',
    destinationName: "Cox's Bazar",
    listedFareMinor: 420000,
    offeredFareMinor: 370000,
    counterFareMinor: null,
    rideDate: '2026-12-06',
    pickupTime: '08:30',
    pickupPoint: 'Sayeman Beach Resort Gate',
    message: 'Couple trip, light luggage only. Can we do Tk 3,700 for 9 hours?',
    status: 'PENDING',
  },
];

export const INITIAL_RIDE_JOBS: RideJob[] = [
  {
    id: 'rjob-1',
    publicRef: 'RIDE-91C4D0',
    requestRef: 'RREQ-77B109',
    providerName: 'SeaBreeze Fleet BD',
    destinationName: "Cox's Bazar",
    vehicleType: 'CAR',
    vehicleLabel: 'Toyota Premio F-EX (AC Sedan)',
    withDriver: true,
    pickupPoint: "Cox's Bazar Airport",
    dropoffPoint: 'Himchhari & Inani Beach Drop',
    rideDate: '2026-12-02',
    timeWindow: '10:00 – 15:00',
    passengerCount: 3,
    priceUnit: 'PER_HOUR',
    unitPriceMinor: 50000,
    includedHours: 4,
    extraHourPriceMinor: 45000,
    estimatedTotalMinor: 200000,
    depositMinor: 40000,
    actualHours: 5,
    finalTotalMinor: 245000,
    balanceMinor: 205000,
    status: 'COMPLETED',
  },
];

export function computeRideTotalMinor(
  priceUnit: RidePriceUnit,
  unitPriceMinor: number,
  includedHours: number,
  extraHourPriceMinor: number,
  hoursUsed: number,
  seatsOrQty = 1,
): number {
  const safeHours = Math.max(0, hoursUsed);
  const safeQty = Math.max(1, seatsOrQty);
  if (priceUnit === 'PER_SEAT') {
    return unitPriceMinor * safeQty;
  }
  if (priceUnit === 'PER_HOUR') {
    const baseHours = Math.max(1, includedHours);
    const extraHours = Math.max(0, safeHours - baseHours);
    return unitPriceMinor * baseHours + extraHours * extraHourPriceMinor;
  }
  // PER_TRIP or FULL_DAY
  const extraHours = Math.max(0, safeHours - includedHours);
  return unitPriceMinor + extraHours * extraHourPriceMinor;
}

export function computeRideDepositMinor(totalMinor: number, percent = 20): number {
  if (totalMinor <= 0) return 0;
  return Math.max(100, Math.round((totalMinor * percent) / 100));
}

export function formatBdtMinor(minor: number, lang: 'en' | 'bn' = 'en'): string {
  const bdt = Math.round(minor / 100);
  return lang === 'bn' ? `৳ ${bdt.toLocaleString('bn-BD')}` : `Tk ${bdt.toLocaleString('en-US')}`;
}

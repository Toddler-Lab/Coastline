/**
 * Shared contracts for the interactive Tour Planner & Hired Ride Route Sharing.
 */

export const TOUR_STOP_CATEGORIES = [
  'FOOD',
  'TOURIST_SPOT',
  'VIEWPOINT',
  'NATURE',
  'CULTURE',
  'FACILITY',
] as const;
export type TourStopCategory = (typeof TOUR_STOP_CATEGORIES)[number];

export const TOUR_PLACE_SOURCES = ['COASTLINE', 'OSM', 'FIXTURE', 'MAP_PIN'] as const;
export type TourPlaceSource = (typeof TOUR_PLACE_SOURCES)[number];

export const TOUR_CANDIDATE_KINDS = ['COASTLINE_LISTING', 'GENERAL_PLACE'] as const;
export type TourCandidateKind = (typeof TOUR_CANDIDATE_KINDS)[number];

export const TOUR_FRESHNESS_STATES = ['RECENT', 'STALE', 'UNKNOWN'] as const;
export type TourFreshness = (typeof TOUR_FRESHNESS_STATES)[number];

export interface GeoJsonLineString {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface TourPlacePoint {
  name: string;
  nameBn?: string | null;
  subtitle?: string | null;
  latitude: number;
  longitude: number;
  placeRef?: string | null;
  source: TourPlaceSource;
  listingPublicId?: string | null;
  bookHref?: string | null;
}

export interface TourCheckpointDto {
  id: string;
  name: string;
  nameBn?: string | null;
  category: TourStopCategory;
  kind: TourCandidateKind;
  latitude: number;
  longitude: number;
  sourceName: string;
  attribution?: string | null;
  listingPublicId?: string | null;
  bookHref?: string | null;
}

export interface TourStopSourceDto {
  name: string;
  ref: string;
  url: string | null;
  attribution: string;
  retrievedAt: string;
}

export interface TourStopCandidateDto {
  candidateId: string;
  name: string;
  nameBn?: string | null;
  category: TourStopCategory;
  kind: TourCandidateKind;
  latitude: number;
  longitude: number;
  description: string | null;
  distanceFromRouteMeters: number | null;
  /** Normalized 0..1 progress along the route from origin to destination. */
  routeProgress: number;
  source: TourStopSourceDto;
  freshness: TourFreshness;
  listingPublicId: string | null;
}

export interface TourRoutePresetDto {
  slug: string;
  title: string;
  titleBn?: string | null;
  subtitle: string;
  origin: TourPlacePoint;
  destination: TourPlacePoint;
}

export interface ComputeTourRouteRequest {
  availableMinutes?: number;
  interests?: TourStopCategory[];
  visitMinutes?: number;
  origin: TourPlacePoint;
  destination: TourPlacePoint;
  checkpoints?: TourCheckpointDto[];
  categories?: TourStopCategory[];
  corridorMeters?: number;
}

export interface TourScheduleDto {
  availableMinutes: number;
  travelMinutes: number | null;
  visitMinutes: number;
  totalMinutes: number | null;
  exceedsAvailableTime: boolean | null;
  stops: Array<{
    candidateId: string;
    arrivalOffsetMinutes: number | null;
    visitMinutes: number;
    reasonCode: 'MATCHES_INTEREST' | 'ALONG_ROUTE';
  }>;
}

export interface ComputeTourRouteResponse {
  schedule?: TourScheduleDto;
  geometry: GeoJsonLineString;
  geometrySource: string;
  attribution: string;
  isDemoGeometry: boolean;
  distanceMeters: number | null;
  durationSeconds: number | null;
  candidates: TourStopCandidateDto[];
  limitations: string[];
  externalNavigationUrl: string;
}

export interface CreateSharedTourRouteRequest {
  title?: string;
  origin: TourPlacePoint;
  destination: TourPlacePoint;
  checkpoints: TourCheckpointDto[];
  geometry: GeoJsonLineString;
  geometrySource: string;
  isDemoGeometry: boolean;
  distanceMeters?: number | null;
  durationSeconds?: number | null;
}

export interface SharedTourRouteSummaryDto {
  id: string;
  shareCode: string;
  title: string;
  origin: TourPlacePoint;
  destination: TourPlacePoint;
  checkpoints: TourCheckpointDto[];
  distanceMeters: number | null;
  durationSeconds: number | null;
  isDemoGeometry: boolean;
  externalNavigationUrl: string;
}

export interface LinkedRideRequestSummaryDto {
  id: string;
  publicRef: string;
  vehicleType: string;
  rideDate: string;
  status: string;
  bidCount: number;
}

export interface LinkedRideJobSummaryDto {
  id: string;
  publicRef: string;
  vehicleLabel: string;
  providerName: string;
  rideDate: string;
  status: string;
}

export interface LinkedRideSummaryDto {
  rideRequests: LinkedRideRequestSummaryDto[];
  rideJobs: LinkedRideJobSummaryDto[];
}

export interface TourRouteHistoryItemDto {
  id: string;
  shareCode: string;
  title: string;
  origin: Pick<TourPlacePoint, 'name' | 'nameBn'>;
  destination: Pick<TourPlacePoint, 'name' | 'nameBn'>;
  checkpointCount: number;
  bookableStopCount: number;
  distanceMeters: number | null;
  durationSeconds: number | null;
  linkedRideRequestCount: number;
  linkedRideJobCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateTourRouteTitleRequest {
  title: string;
}

export interface SharedTourRouteDto extends SharedTourRouteSummaryDto {
  expiresAt: string | null;
  isOwner: boolean;
  canEdit: boolean;
  canDelete: boolean;
  linkedRides?: LinkedRideSummaryDto;
  attribution: string;
  geometry: GeoJsonLineString;
  geometrySource: string;
  createdAt: string;
}

export interface PlannerDestinationDto {
  slug: string;
  name: string;
  nameBn?: string | null;
  accent: string;
  latitude: number;
  longitude: number;
  mapZoom: number;
  placeCount: number;
}

export type PlannerListingType = 'SPOT' | 'STAY' | 'DINING' | 'ACTIVITY';

export interface ListedPlannerPlaceDto {
  id: string;
  name: string;
  nameBn?: string | null;
  destinationSlug: string;
  destinationName: string;
  category: TourStopCategory;
  kind: TourCandidateKind;
  listingType?: PlannerListingType;
  subtitle: string | null;
  description: string | null;
  latitude: number;
  longitude: number;
  imageUrl: string | null;
  href: string;
  bookHref?: string | null;
  listingPublicId: string | null;
  fromPriceMinor?: number | null;
  currency?: string | null;
  ratingAvg?: number | null;
  ratingCount?: number | null;
}

export interface PlannerCatalogResponse {
  destinations: PlannerDestinationDto[];
  places: ListedPlannerPlaceDto[];
}

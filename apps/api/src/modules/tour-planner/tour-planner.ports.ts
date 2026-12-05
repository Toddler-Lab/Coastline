import type {
  GeoJsonLineString,
  TourPlacePoint,
  TourStopCandidateDto,
  TourStopCategory,
} from '@coastline/api-contracts';

export interface RouteComputationResult {
  geometry: GeoJsonLineString;
  geometrySource: string;
  attribution: string;
  isDemoGeometry: boolean;
  distanceMeters: number | null;
  durationSeconds: number | null;
  limitations: string[];
}

export interface GeocodingProvider {
  search(query: string): Promise<TourPlacePoint[]>;
}

export interface RouteProvider {
  computeRoute(
    waypoints: Array<{ latitude: number; longitude: number }>,
  ): Promise<RouteComputationResult>;
}

export interface PlaceDiscoveryProvider {
  discoverAlongRoute(params: {
    geometry: GeoJsonLineString;
    corridorMeters: number;
    categories?: TourStopCategory[];
  }): Promise<{ candidates: TourStopCandidateDto[]; limitations: string[] }>;
}

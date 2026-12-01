import type { ListingSummaryDto, ListingType } from './offerings';

export interface SearchDestinationResultDto {
  slug: string;
  name: string;
  nameBn: string | null;
  tagline: string;
  accent: string;
}

export interface SearchSpotResultDto {
  slug: string;
  name: string;
  nameBn: string | null;
  kind: string;
  destinationSlug: string;
  destinationName: string;
}

export interface SearchProviderResultDto {
  publicId: string;
  name: string;
  nameBn: string | null;
  kindSummary: string | null;
  destinationSlug: string;
  destinationName: string;
}

export interface SearchResponseDto {
  query: string;
  destinations: SearchDestinationResultDto[];
  spots: SearchSpotResultDto[];
  listings: ListingSummaryDto[];
  providers: SearchProviderResultDto[];
}

export interface NearbyItemDto {
  id: string;
  publicId: string;
  slug: string;
  type: ListingType;
  title: string;
  titleBn: string | null;
  summary: string;
  destinationSlug: string;
  spotSlug: string | null;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  fromPriceMinor: number;
  currency: string;
  featuredImage: string | null;
  attributes: Record<string, unknown>;
}

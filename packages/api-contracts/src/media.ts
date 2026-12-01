export const MEDIA_PURPOSES = [
  'LISTING',
  'DESTINATION',
  'SPOT',
  'PORTFOLIO',
  'LOST_FOUND',
  'COMPLAINT',
  'JOB_PREVIEW',
  'PROVIDER_DOC',
] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];

export const MEDIA_VISIBILITIES = ['PUBLIC', 'PRIVATE'] as const;
export type MediaVisibility = (typeof MEDIA_VISIBILITIES)[number];

export const MEDIA_SIZES = ['thumb', 'medium', 'full'] as const;
export type MediaSize = (typeof MEDIA_SIZES)[number];

export interface MediaDto {
  id: string;
  mime: string;
  bytes: number;
  width: number;
  height: number;
  purpose: MediaPurpose;
  visibility: MediaVisibility;
  credit: string | null;
  url: string;
  createdAt: string;
}

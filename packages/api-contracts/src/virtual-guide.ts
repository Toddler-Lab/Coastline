/**
 * Shared contracts for the chatbot-style Virtual Guide (Google AI Studio / fallback).
 */

export const VIRTUAL_GUIDE_MODES = ['AI', 'FALLBACK'] as const;
export type VirtualGuideMode = (typeof VIRTUAL_GUIDE_MODES)[number];

export interface VirtualGuideHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export const VIRTUAL_GUIDE_ROUTE_GEOMETRY = ['ROAD', 'PREVIEW', 'NONE'] as const;
export type VirtualGuideRouteGeometry = (typeof VIRTUAL_GUIDE_ROUTE_GEOMETRY)[number];

/** Catalogue spot IDs are `spot:<uuid>` (canonical 8-4-4-4-12 hex); slugs and other kinds are not accepted. */
export const SPOT_PLACE_ID_PATTERN =
  /^spot:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The planner route the visitor is looking at, sent as catalogue IDs only. */
export interface VirtualGuideRouteContext {
  placeIds: string[];
  unlistedPointCount: number;
  geometry: VirtualGuideRouteGeometry;
}

export interface VirtualGuideChatRequest {
  message: string;
  history?: VirtualGuideHistoryTurn[];
  destinationSlug?: string | null;
  locale?: 'en' | 'bn';
  route?: VirtualGuideRouteContext | null;
}

export type VirtualGuideLinkKind = 'DESTINATION' | 'SPOT' | 'LISTING' | 'PLANNER' | 'EMERGENCY';

export interface VirtualGuideSuggestedLink {
  title: string;
  titleBn?: string | null;
  subtitle?: string | null;
  href: string;
  kind: VirtualGuideLinkKind;
}

export interface VirtualGuideChatResponse {
  reply: string;
  mode: VirtualGuideMode;
  model: string | null;
  suggestedLinks: VirtualGuideSuggestedLink[];
  disclaimer: string;
  notice?: string | null;
}

export interface VirtualGuideStarterPrompt {
  id: string;
  labelEn: string;
  labelBn: string;
  promptEn: string;
  promptBn: string;
}

export interface VirtualGuideStatusResponse {
  available: boolean;
  mode: VirtualGuideMode;
  model: string | null;
  starterPrompts: VirtualGuideStarterPrompt[];
}

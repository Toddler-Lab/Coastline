/**
 * Shared contracts for the chatbot-style Virtual Guide (Google AI Studio / fallback).
 */

export const VIRTUAL_GUIDE_MODES = ['AI', 'FALLBACK'] as const;
export type VirtualGuideMode = (typeof VIRTUAL_GUIDE_MODES)[number];

export interface VirtualGuideHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface VirtualGuideChatRequest {
  message: string;
  history?: VirtualGuideHistoryTurn[];
  destinationSlug?: string | null;
  locale?: 'en' | 'bn';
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

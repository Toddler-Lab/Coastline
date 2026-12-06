/**
 * Shared messaging, inbox, and notification contracts (WP-24).
 */

export const CONVERSATION_SUBJECT_TYPES = ['BOOKING', 'REQUEST', 'COMPLAINT', 'CLAIM'] as const;
export type ConversationSubjectType = (typeof CONVERSATION_SUBJECT_TYPES)[number];

export const MESSAGE_MAX_LENGTH = 2000;

export const NOTIFICATION_KINDS = [
  'MESSAGE',
  'BOOKING_CONFIRMED',
  'PAYMENT',
  'COMPLAINT_UPDATED',
  'LOST_FOUND_MATCH',
  'SPOT_ALERT',
  'SYSTEM',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export interface CreateConversationRequest {
  subjectType: ConversationSubjectType;
  subjectId: string;
  /** Only used when a tourist initiates a thread for a REQUEST with multiple bidding providers. */
  providerId?: string;
}

export interface SendMessageRequest {
  body: string;
}

export interface MarkNotificationsReadRequest {
  ids?: string[];
  all?: boolean;
}

export interface ConversationParticipantDto {
  id: string;
  name: string;
}

export interface ConversationProviderDto {
  id: string;
  publicId: string;
  name: string;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface ConversationLastMessageDto {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface ConversationSummaryDto {
  id: string;
  subjectType: ConversationSubjectType;
  subjectId: string;
  subjectLabel: string;
  subjectLink: string | null;
  tourist: ConversationParticipantDto;
  provider: ConversationProviderDto | null;
  lastMessage: ConversationLastMessageDto | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetailDto {
  id: string;
  subjectType: ConversationSubjectType;
  subjectId: string;
  subjectLabel: string;
  subjectLink: string | null;
  tourist: ConversationParticipantDto;
  provider: ConversationProviderDto | null;
  createdAt: string;
  updatedAt: string;
  messages: MessageDto[];
}

export interface NotificationDto {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface InboxDto {
  conversations: ConversationSummaryDto[];
  notifications: NotificationDto[];
  unreadMessagesCount: number;
  unreadNotificationsCount: number;
  totalUnreadCount: number;
}

export interface MarkNotificationsReadResponse {
  markedCount: number;
  unreadNotificationsCount: number;
}

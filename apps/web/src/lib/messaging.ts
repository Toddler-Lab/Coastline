'use client';

import useSWR from 'swr';
import type {
  ConversationDetailDto,
  ConversationSummaryDto,
  CreateConversationRequest,
  InboxDto,
  MarkNotificationsReadRequest,
  MarkNotificationsReadResponse,
  MessageDto,
} from '@coastline/api-contracts';
import { useSession } from '@/components/patterns/session';
import { clientApi } from './api';

const enc = encodeURIComponent;

export const messagingApi = {
  getInbox: () => clientApi<InboxDto>('/inbox'),
  getConversation: (conversationId: string) =>
    clientApi<ConversationDetailDto>(`/inbox/${enc(conversationId)}`),
  createConversation: (input: CreateConversationRequest) =>
    clientApi<ConversationSummaryDto>('/conversations', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  sendMessage: (conversationId: string, body: string) =>
    clientApi<MessageDto>(`/inbox/${enc(conversationId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  markNotificationsRead: (input: MarkNotificationsReadRequest) =>
    clientApi<MarkNotificationsReadResponse>('/notifications/read', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};

export function inboxSwrKey(userId: string | null | undefined) {
  return userId ? (['inbox', userId] as const) : null;
}

export function useInbox() {
  const { user, userId } = useSession();
  const key = user ? inboxSwrKey(userId || user.id) : null;
  return useSWR<InboxDto>(key, () => messagingApi.getInbox(), {
    revalidateOnFocus: true,
    refreshInterval: 30_000,
    shouldRetryOnError: false,
  });
}

export function useUnreadCount(): number {
  const { data } = useInbox();
  return data?.totalUnreadCount ?? 0;
}

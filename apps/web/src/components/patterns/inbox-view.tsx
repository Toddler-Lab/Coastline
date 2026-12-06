'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import useSWR, { useSWRConfig } from 'swr';
import {
  MESSAGE_MAX_LENGTH,
  type ConversationDetailDto,
  type ConversationSubjectType,
  type NotificationDto,
  type NotificationKind,
} from '@coastline/api-contracts';
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  CheckCheck,
  CreditCard,
  ExternalLink,
  Flag,
  Inbox,
  MessageSquare,
  PackageSearch,
  Send,
  TriangleAlert,
} from '@/components/ui/icons';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback-states';
import { useSession } from '@/components/patterns/session';
import { cn } from '@/lib/cn';
import { inboxSwrKey, messagingApi, useInbox } from '@/lib/messaging';
import type { Tone } from '@/lib/tone';

type InboxTab = 'notifications' | 'conversations';

const SUBJECT_BADGE: Record<ConversationSubjectType, { label: string; tone: Tone }> = {
  BOOKING: { label: 'Booking', tone: 'primary' },
  REQUEST: { label: 'Request', tone: 'info' },
  COMPLAINT: { label: 'Complaint', tone: 'warn' },
  CLAIM: { label: 'Claim', tone: 'neutral' },
};

function notificationIcon(kind: NotificationKind) {
  switch (kind) {
    case 'MESSAGE':
      return MessageSquare;
    case 'BOOKING_CONFIRMED':
      return CalendarDays;
    case 'PAYMENT':
      return CreditCard;
    case 'COMPLAINT_UPDATED':
      return Flag;
    case 'LOST_FOUND_MATCH':
      return PackageSearch;
    case 'SPOT_ALERT':
      return TriangleAlert;
    default:
      return Bell;
  }
}

function notificationTone(kind: NotificationKind): string {
  switch (kind) {
    case 'BOOKING_CONFIRMED':
      return 'bg-success/15 text-success';
    case 'COMPLAINT_UPDATED':
      return 'bg-warn/15 text-warn';
    case 'LOST_FOUND_MATCH':
      return 'bg-info/15 text-info';
    case 'SPOT_ALERT':
      return 'bg-danger/15 text-danger';
    default:
      return 'bg-primary-soft text-primary';
  }
}

function formatDhakaTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function InboxContent({ workspace }: { workspace: 'visitor' | 'provider' }) {
  const searchParams = useSearchParams();
  const initialThread = searchParams.get('thread');
  const initialTab = searchParams.get('tab');

  const { user, userId } = useSession();
  const effectiveUserId = userId || user?.id || '';
  const { mutate } = useSWRConfig();
  const { data: inbox, error, isLoading, mutate: mutateInbox } = useInbox();

  const [tab, setTab] = useState<InboxTab>(() =>
    initialThread || initialTab === 'conversations' ? 'conversations' : 'notifications',
  );
  const [selectedId, setSelectedId] = useState<string | null>(initialThread);
  const [composerBody, setComposerBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    if (initialThread) {
      setTab('conversations');
      setSelectedId(initialThread);
    }
  }, [initialThread]);

  const conversations = inbox?.conversations ?? [];
  const notifications = inbox?.notifications ?? [];

  useEffect(() => {
    if (tab === 'conversations' && !selectedId && conversations.length > 0) {
      setSelectedId(conversations[0].id);
    }
  }, [tab, selectedId, conversations]);

  const activeThreadKey =
    selectedId && effectiveUserId ? (['inbox-thread', effectiveUserId, selectedId] as const) : null;

  const {
    data: thread,
    error: threadError,
    isLoading: threadLoading,
    mutate: mutateThread,
  } = useSWR<ConversationDetailDto>(
    activeThreadKey,
    () => messagingApi.getConversation(selectedId!),
    {
      onSuccess: () => {
        if (effectiveUserId) {
          void mutate(inboxSwrKey(effectiveUserId));
        }
      },
    },
  );

  const selectedSummary = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId],
  );

  async function handleMarkAllRead() {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await messagingApi.markNotificationsRead({ all: true });
      await mutateInbox();
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleMarkOneRead(notification: NotificationDto) {
    if (notification.readAt) return;
    await messagingApi.markNotificationsRead({ ids: [notification.id] });
    await mutateInbox();
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || sending) return;
    const trimmed = composerBody.trim();
    if (!trimmed || trimmed.length > MESSAGE_MAX_LENGTH) return;

    setSending(true);
    setSendError(null);
    try {
      await messagingApi.sendMessage(selectedId, trimmed);
      setComposerBody('');
      await Promise.all([mutateThread(), mutateInbox()]);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex gap-2">
          <Skeleton className="h-10 w-36 rounded-full" />
          <Skeleton className="h-10 w-36 rounded-full" />
        </div>
        <Skeleton className="h-28 w-full rounded-md" />
        <Skeleton className="h-28 w-full rounded-md" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Could not load inbox"
        message={error instanceof Error ? error.message : 'Please try again.'}
        onRetry={() => void mutateInbox()}
      />
    );
  }

  const unreadNotifications = inbox?.unreadNotificationsCount ?? 0;
  const unreadMessages = inbox?.unreadMessagesCount ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div role="tablist" aria-label="Inbox sections" className="flex gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'notifications'}
            onClick={() => setTab('notifications')}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-label transition-colors',
              tab === 'notifications'
                ? 'bg-action-bg text-action-fg'
                : 'bg-surface-alt text-muted hover:text-fg',
            )}
          >
            <Bell aria-hidden className="size-4" />
            <span>Notifications</span>
            {unreadNotifications > 0 ? (
              <span className="rounded-full bg-bg/25 px-2 py-0.5 text-caption tabular">
                {unreadNotifications}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'conversations'}
            onClick={() => setTab('conversations')}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-label transition-colors',
              tab === 'conversations'
                ? 'bg-action-bg text-action-fg'
                : 'bg-surface-alt text-muted hover:text-fg',
            )}
          >
            <MessageSquare aria-hidden className="size-4" />
            <span>Conversations</span>
            {unreadMessages > 0 ? (
              <span className="rounded-full bg-bg/25 px-2 py-0.5 text-caption tabular">
                {unreadMessages}
              </span>
            ) : null}
          </button>
        </div>

        {tab === 'notifications' && unreadNotifications > 0 ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={markingAll}
            onClick={() => void handleMarkAllRead()}
          >
            <CheckCheck aria-hidden className="size-4" />
            {markingAll ? 'Marking…' : 'Mark all read'}
          </Button>
        ) : null}
      </div>

      {tab === 'notifications' ? (
        notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You are all caught up"
            body={
              workspace === 'provider'
                ? 'New guest messages and booking updates will appear here.'
                : 'Booking confirmations, complaint updates, lost-and-found matches, and messages appear here.'
            }
            action={
              workspace === 'visitor'
                ? { label: 'View Trips', href: '/trips' }
                : { label: 'Go to Today', href: '/provider' }
            }
          />
        ) : (
          <ul className="space-y-3">
            {notifications.map((item) => {
              const Icon = notificationIcon(item.kind);
              const isUnread = item.readAt === null;
              return (
                <li
                  key={item.id}
                  className={cn(
                    'rounded-md border p-4 transition-colors',
                    isUnread ? 'border-primary/40 bg-primary-soft/40' : 'border-line bg-surface',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-md',
                        notificationTone(item.kind),
                      )}
                    >
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h2 className="text-title-sm text-fg">{item.title}</h2>
                          {isUnread ? (
                            <span
                              className="inline-block size-2 rounded-full bg-primary"
                              aria-label="Unread"
                            />
                          ) : null}
                        </div>
                        <time className="text-caption text-muted">
                          {formatDhakaTime(item.createdAt)}
                        </time>
                      </div>
                      <p className="mt-1 text-body-sm text-muted">{item.body}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        {item.link ? (
                          <Link
                            href={item.link}
                            onClick={() => void handleMarkOneRead(item)}
                            className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                          >
                            <span>Open</span>
                            <ExternalLink aria-hidden className="size-3.5" />
                          </Link>
                        ) : null}
                        {isUnread ? (
                          <button
                            type="button"
                            onClick={() => void handleMarkOneRead(item)}
                            className="text-caption font-semibold text-muted hover:text-fg"
                          >
                            Mark read
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No conversations yet"
          body={
            workspace === 'provider'
              ? 'Threads with guests regarding bookings, quote requests, or claims appear here.'
              : 'Start a conversation from a booking ticket, photographer request, or support report.'
          }
          action={
            workspace === 'visitor'
              ? { label: 'Browse Trips', href: '/trips' }
              : { label: 'View Bookings', href: '/provider/bookings' }
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          {/* Thread list */}
          <aside
            aria-label="Conversation threads"
            className={cn('space-y-2', selectedId ? 'hidden lg:block' : 'block')}
          >
            {conversations.map((conv) => {
              const active = conv.id === selectedId;
              const badge = SUBJECT_BADGE[conv.subjectType];
              const counterparty =
                workspace === 'provider'
                  ? conv.tourist.name
                  : (conv.provider?.name ?? 'Coastline Support');

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className={cn(
                    'w-full rounded-md border p-3.5 text-left transition-colors',
                    active
                      ? 'border-primary bg-primary-soft'
                      : 'border-line bg-surface hover:bg-surface-alt',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                    {conv.unreadCount > 0 ? (
                      <span className="rounded-full bg-action-bg px-2 py-0.5 text-caption font-semibold text-action-fg tabular">
                        {conv.unreadCount}
                      </span>
                    ) : (
                      <span className="text-caption text-muted">
                        {formatDhakaTime(conv.updatedAt)}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 truncate text-title-sm text-fg">{counterparty}</p>
                  <p className="truncate text-caption text-muted">{conv.subjectLabel}</p>
                  {conv.lastMessage ? (
                    <p className="mt-1.5 line-clamp-2 text-body-sm text-muted">
                      {conv.lastMessage.senderId === effectiveUserId ? 'You: ' : ''}
                      {conv.lastMessage.body}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-body-sm italic text-muted">No messages yet</p>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Thread detail */}
          <section
            aria-label="Conversation detail"
            className={cn(
              'flex min-h-[460px] flex-col rounded-md border border-line bg-surface',
              selectedId ? 'flex' : 'hidden lg:flex',
            )}
          >
            {!selectedId ? (
              <div className="m-auto p-6 text-center text-body-sm text-muted">
                Select a conversation to view messages.
              </div>
            ) : threadLoading && !thread ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-14 w-full rounded-md" />
                <Skeleton className="h-20 w-3/4 rounded-md" />
                <Skeleton className="ml-auto h-20 w-3/4 rounded-md" />
              </div>
            ) : threadError ? (
              <div className="p-4">
                <ErrorState
                  title="Could not load conversation"
                  message={threadError instanceof Error ? threadError.message : 'Please try again.'}
                  onRetry={() => void mutateThread()}
                />
              </div>
            ) : (
              <>
                {/* Pinned subject header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      aria-label="Back to conversations"
                      className="grid size-9 place-items-center rounded-sm bg-surface-alt text-fg lg:hidden"
                    >
                      <ArrowLeft aria-hidden className="size-4" />
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-title-sm text-fg">
                          {workspace === 'provider'
                            ? (thread?.tourist.name ?? selectedSummary?.tourist.name)
                            : (thread?.provider?.name ??
                              selectedSummary?.provider?.name ??
                              'Coastline Support')}
                        </p>
                        <Badge
                          tone={
                            SUBJECT_BADGE[
                              thread?.subjectType ?? selectedSummary?.subjectType ?? 'BOOKING'
                            ].tone
                          }
                        >
                          {
                            SUBJECT_BADGE[
                              thread?.subjectType ?? selectedSummary?.subjectType ?? 'BOOKING'
                            ].label
                          }
                        </Badge>
                      </div>
                      <p className="truncate text-caption text-muted">
                        {thread?.subjectLabel ?? selectedSummary?.subjectLabel}
                      </p>
                    </div>
                  </div>

                  {(thread?.subjectLink ?? selectedSummary?.subjectLink) ? (
                    <Link
                      href={(thread?.subjectLink ?? selectedSummary?.subjectLink)!}
                      className={buttonClass('secondary', 'sm')}
                    >
                      <span>View details</span>
                      <ExternalLink aria-hidden className="size-3.5" />
                    </Link>
                  ) : null}
                </div>

                {/* Messages */}
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {(thread?.messages ?? []).length === 0 ? (
                    <p className="py-8 text-center text-body-sm text-muted">
                      No messages yet. Send a message below to start the conversation.
                    </p>
                  ) : (
                    (thread?.messages ?? []).map((msg) => {
                      const mine = msg.senderId === effectiveUserId;
                      return (
                        <div
                          key={msg.id}
                          className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}
                        >
                          <div
                            className={cn(
                              'max-w-[85%] rounded-md px-3.5 py-2.5 text-body-sm',
                              mine
                                ? 'bg-action-bg text-action-fg'
                                : 'border border-line bg-surface-alt text-fg',
                            )}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                          </div>
                          <span className="mt-1 text-caption text-muted">
                            {mine ? 'You' : msg.senderName} · {formatDhakaTime(msg.createdAt)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Text-only composer */}
                <form
                  onSubmit={(e) => void handleSendMessage(e)}
                  className="border-t border-line p-3"
                >
                  {sendError ? (
                    <p role="alert" className="mb-2 text-caption text-danger">
                      {sendError}
                    </p>
                  ) : null}
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <label htmlFor="inbox-composer" className="sr-only">
                        Message
                      </label>
                      <textarea
                        id="inbox-composer"
                        rows={2}
                        maxLength={MESSAGE_MAX_LENGTH}
                        value={composerBody}
                        onChange={(e) => setComposerBody(e.target.value)}
                        placeholder="Write a message (text only)…"
                        className="w-full resize-none rounded-sm border border-line bg-surface-alt px-3 py-2 text-body-sm text-fg placeholder:text-muted focus:border-primary focus:outline-none"
                      />
                      <div className="mt-1 flex items-center justify-between text-caption text-muted">
                        <span>Text only · max {MESSAGE_MAX_LENGTH} characters</span>
                        <span className="tabular">
                          {composerBody.length}/{MESSAGE_MAX_LENGTH}
                        </span>
                      </div>
                    </div>
                    <Button
                      type="submit"
                      size="md"
                      disabled={
                        sending ||
                        composerBody.trim().length === 0 ||
                        composerBody.trim().length > MESSAGE_MAX_LENGTH
                      }
                    >
                      <Send aria-hidden className="size-4" />
                      <span>{sending ? 'Sending' : 'Send'}</span>
                    </Button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export function InboxView({ workspace }: { workspace: 'visitor' | 'provider' }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64 rounded-full" />
          <Skeleton className="h-32 w-full rounded-md" />
        </div>
      }
    >
      <InboxContent workspace={workspace} />
    </Suspense>
  );
}

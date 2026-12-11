'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type {
  VirtualGuideHistoryTurn,
  VirtualGuideMode,
  VirtualGuideRouteContext,
  VirtualGuideStarterPrompt,
  VirtualGuideSuggestedLink,
} from '@coastline/api-contracts';
import { useLanguage } from '@/components/patterns/language';
import { Button } from '@/components/ui/button';
import {
  AlertTriangle,
  Compass,
  ExternalLink,
  MapPin,
  MessageSquare,
  Send,
  Sparkles,
} from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { getVirtualGuideStatus, sendVirtualGuideMessage } from '@/lib/virtual-guide-api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: VirtualGuideMode;
  suggestedLinks?: VirtualGuideSuggestedLink[];
  notice?: string | null;
}

const SESSION_KEY = 'coastline_virtual_guide_v1';

const DESTINATION_CHIPS: Array<{ slug: string | null; en: string; bn: string }> = [
  { slug: null, en: 'All Bangladesh', bn: 'সারা বাংলাদেশ' },
  { slug: 'coxs-bazar', en: "Cox's Bazar", bn: 'কক্সবাজার' },
  { slug: 'sylhet', en: 'Sylhet', bn: 'সিলেট' },
  { slug: 'rangamati', en: 'Rangamati', bn: 'রাঙামাটি' },
  { slug: 'bandarban', en: 'Bandarban', bn: 'বান্দরবান' },
  { slug: 'sundarbans', en: 'Sundarbans', bn: 'সুন্দরবন' },
];

const DEFAULT_STARTER_PROMPTS: VirtualGuideStarterPrompt[] = [
  {
    id: 'coxs-bazar-day',
    labelEn: "1-day Cox's Bazar plan",
    labelBn: 'কক্সবাজার ১ দিনের পরিকল্পনা',
    promptEn: "Plan a 1-day Cox's Bazar trip with beaches, sunset viewpoints, and seafood.",
    promptBn: 'কক্সবাজারে ১ দিনের ভ্রমণ পরিকল্পনা দিন — সৈকত, সূর্যাস্ত এবং সামুদ্রিক খাবারসহ।',
  },
  {
    id: 'sylhet-nature',
    labelEn: 'Ratargul & Jaflong tips',
    labelBn: 'রাতারগুল ও জাফলং টিপস',
    promptEn: 'What spots and boats can I explore in Sylhet around Ratargul and Jaflong?',
    promptBn: 'সিলেটে রাতারগুল ও জাফলং এলাকায় কী কী দেখা ও বুক করা যায়?',
  },
  {
    id: 'rangamati-lake',
    labelEn: 'Kaptai Lake cruise',
    labelBn: 'কাপ্তাই লেক ভ্রমণ',
    promptEn: 'Suggest a Kaptai Lake boat trip and scenic spots in Rangamati.',
    promptBn: 'রাঙামাটিতে কাপ্তাই লেক বোট ট্রিপ ও দর্শনীয় স্থান সম্পর্কে বলুন।',
  },
  {
    id: 'how-to-book',
    labelEn: 'What can I book here?',
    labelBn: 'এখানে কী কী বুক করা যায়?',
    promptEn: 'What services can I book on Coastline and how does the route planner work?',
    promptBn: 'কোস্টলাইনে কী কী সেবা বুক করা যায় এবং রুট প্ল্যানার কীভাবে কাজ করে?',
  },
];

/** Offered first while a route is on screen in the planner. */
const ROUTE_STARTER_PROMPT: VirtualGuideStarterPrompt = {
  id: 'route-stops',
  labelEn: 'What should I stop for along this route?',
  labelBn: 'এই রুটে কোথায় কোথায় থামা উচিত?',
  promptEn: 'What should I stop for along this route?',
  promptBn: 'এই রুটে কোথায় কোথায় থামা উচিত?',
};

export interface VirtualGuideChatProps {
  variant?: 'page' | 'sheet' | 'panel';
  onNavigate?: () => void;
  /** The route on screen in the planner, sent with every message when present. */
  route?: VirtualGuideRouteContext | null;
}

export function VirtualGuideChat({
  variant = 'page',
  onNavigate,
  route = null,
}: VirtualGuideChatProps) {
  const { lang } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [destinationSlug, setDestinationSlug] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);
  const [statusMode, setStatusMode] = useState<VirtualGuideMode>('FALLBACK');
  const [starterPrompts, setStarterPrompts] =
    useState<VirtualGuideStarterPrompt[]>(DEFAULT_STARTER_PROMPTS);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  // Restore conversation from sessionStorage on mount
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          messages?: ChatMessage[];
          destinationSlug?: string | null;
        };
        if (Array.isArray(parsed.messages)) {
          setMessages(parsed.messages.slice(-20));
        }
        if (typeof parsed.destinationSlug === 'string' || parsed.destinationSlug === null) {
          setDestinationSlug(parsed.destinationSlug ?? null);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Persist conversation in sessionStorage
  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ messages: messages.slice(-20), destinationSlug }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [messages, destinationSlug]);

  // Load status & starter prompts
  useEffect(() => {
    let active = true;
    getVirtualGuideStatus()
      .then((status) => {
        if (!active) return;
        setStatusMode(status.mode);
        if (status.starterPrompts.length > 0) {
          setStarterPrompts(status.starterPrompts);
        }
      })
      .catch(() => {
        // Keep defaults
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    setError(null);
    setLastFailedText(null);

    const history: VirtualGuideHistoryTurn[] = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      content: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await sendVirtualGuideMessage({
        message: trimmed,
        history,
        destinationSlug,
        locale: lang,
        ...(route ? { route } : {}),
      });
      setStatusMode(res.mode);
      setDisclaimer(res.disclaimer);

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: res.reply,
        mode: res.mode,
        suggestedLinks: res.suggestedLinks,
        notice: res.notice ?? null,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'উত্তর আনা যায়নি। আবার চেষ্টা করুন।'
            : 'Could not reach Virtual Guide. Please try again.',
      );
      setLastFailedText(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleReset = () => {
    setMessages([]);
    setError(null);
    setLastFailedText(null);
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore
    }
  };

  const isSheet = variant === 'sheet';
  const isPanel = variant === 'panel';
  const visibleStarterPrompts = route
    ? [ROUTE_STARTER_PROMPT, ...starterPrompts.filter((sp) => sp.id !== ROUTE_STARTER_PROMPT.id)]
    : starterPrompts;

  return (
    <div
      className={cn(
        'flex flex-col bg-surface text-fg',
        isPanel
          ? 'h-full min-h-0'
          : isSheet
            ? 'h-[calc(100dvh-11rem)] min-h-[420px]'
            : 'min-h-[560px] rounded-3xl border border-line shadow-sm lg:h-[calc(100dvh-13rem)]',
      )}
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-xl bg-primary-soft text-primary">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-fg">
                {lang === 'bn' ? 'নটিক্স · ভার্চুয়াল গাইড' : 'Nautix · Virtual Guide'}
              </h2>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                  statusMode === 'AI'
                    ? 'bg-primary-soft text-primary'
                    : 'border border-line bg-surface-alt text-muted',
                )}
              >
                {statusMode === 'AI'
                  ? lang === 'bn'
                    ? 'সক্রিয়'
                    : 'Online'
                  : lang === 'bn'
                    ? 'ক্যাটালগ গাইড'
                    : 'Catalog Guide'}
              </span>
            </div>
            <p className="text-[11px] text-muted">
              {lang === 'bn'
                ? 'বাংলাদেশের গন্তব্য, স্পট ও বুকিং নিয়ে প্রশ্ন করুন'
                : 'Ask about destinations, spots, food, stays & routes'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 ? (
            <Button size="sm" variant="secondary" onClick={handleReset}>
              {lang === 'bn' ? 'নতুন চ্যাট' : 'New chat'}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Destination focus chips */}
      <div
        role="group"
        aria-label={lang === 'bn' ? 'গন্তব্য বেছে নিন' : 'Filter by destination'}
        className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-line bg-surface-alt/40 px-4 py-2.5"
      >
        {DESTINATION_CHIPS.map((chip) => {
          const active = destinationSlug === chip.slug;
          return (
            <button
              key={chip.slug ?? 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => setDestinationSlug(chip.slug)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition',
                active
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'border border-line bg-surface text-muted hover:text-fg',
              )}
            >
              {lang === 'bn' ? chip.bn : chip.en}
            </button>
          );
        })}
      </div>

      {/* Messages / Starter Prompts */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <div className="rounded-2xl border border-line bg-surface-alt/60 p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                  <Compass className="size-5" aria-hidden />
                </span>
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-fg">
                    {lang === 'bn'
                      ? 'হ্যালো, আমি নটিক্স! আপনার ভ্রমণ পরিকল্পনায় কীভাবে সাহায্য করতে পারি?'
                      : 'Hi, I’m Nautix! How can I help plan your Bangladesh trip?'}
                  </p>
                  <p className="text-xs leading-relaxed text-muted">
                    {lang === 'bn'
                      ? 'যেকোনো গন্তব্য, সৈকত, বোট ট্রিপ, খাবার বা রুট নিয়ে জিজ্ঞাসা করুন। নিচের একটি প্রশ্ন দিয়ে শুরু করতে পারেন।'
                      : 'Ask about destinations, beaches, boat trips, local food, or day plans. Try one of the prompts below to get started.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {visibleStarterPrompts.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => void sendMessage(lang === 'bn' ? sp.promptBn : sp.promptEn)}
                  className="flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface-alt/40 px-3.5 py-2.5 text-left text-xs font-medium text-fg transition hover:border-primary/50 hover:bg-surface-alt"
                >
                  <MessageSquare className="size-4 shrink-0 text-primary" aria-hidden />
                  <span>{lang === 'bn' ? sp.labelBn : sp.labelEn}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'flex flex-col gap-2',
                msg.role === 'user' ? 'items-end' : 'items-start',
              )}
            >
              <div
                className={cn(
                  'max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%]',
                  msg.role === 'user'
                    ? 'bg-primary text-on-primary'
                    : 'border border-line bg-surface-alt/70 text-fg',
                )}
              >
                {msg.notice ? (
                  <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 text-[11px] font-medium text-muted">
                    <AlertTriangle className="size-3.5 shrink-0 text-warn" aria-hidden />
                    <span>{msg.notice}</span>
                  </p>
                ) : null}
                <div className="space-y-1.5 whitespace-pre-line">{msg.content}</div>
              </div>

              {msg.role === 'assistant' && msg.suggestedLinks && msg.suggestedLinks.length > 0 ? (
                <div className="flex max-w-[92%] flex-wrap gap-2 sm:max-w-[85%]">
                  {msg.suggestedLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={onNavigate}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs transition hover:border-primary/50 hover:bg-surface-alt"
                    >
                      {link.kind === 'EMERGENCY' ? (
                        <AlertTriangle className="size-3.5 shrink-0 text-danger" aria-hidden />
                      ) : (
                        <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden />
                      )}
                      <span className="font-semibold text-fg">
                        {lang === 'bn' && link.titleBn ? link.titleBn : link.title}
                      </span>
                      <ExternalLink className="size-3 shrink-0 text-muted" aria-hidden />
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ))
        )}

        {sending ? (
          <div className="flex items-start">
            <div className="rounded-2xl border border-line bg-surface-alt/70 px-4 py-3 text-xs text-muted">
              {lang === 'bn' ? 'নটিক্স উত্তর তৈরি করছে…' : 'Nautix is thinking…'}
            </div>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger"
          >
            <span>{error}</span>
            {lastFailedText ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void sendMessage(lastFailedText)}
              >
                {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
              </Button>
            ) : null}
          </div>
        ) : null}

        <div ref={listEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="shrink-0 border-t border-line bg-surface p-3 sm:p-4"
      >
        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            value={input}
            maxLength={1000}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            placeholder={
              lang === 'bn'
                ? 'কক্সবাজার, সিলেট বা রাঙামাটি নিয়ে যেকোনো প্রশ্ন লিখুন...'
                : "Ask about Cox's Bazar, Sylhet, Rangamati, stays, or routes..."
            }
            aria-label={lang === 'bn' ? 'ভার্চুয়াল গাইডকে প্রশ্ন করুন' : 'Ask Virtual Guide'}
            className="min-h-11 max-h-28 flex-1 resize-none rounded-2xl border border-line bg-surface-alt px-3.5 py-2.5 text-sm text-fg placeholder:text-muted focus:border-primary focus:outline-none"
          />
          <Button
            type="submit"
            variant="primary"
            disabled={sending || input.trim().length === 0}
            aria-label={lang === 'bn' ? 'পাঠান' : 'Send'}
            className="h-11 shrink-0 rounded-2xl px-4"
          >
            <Send className="size-4" aria-hidden />
            <span className="ml-1.5 hidden sm:inline">{lang === 'bn' ? 'পাঠান' : 'Send'}</span>
          </Button>
        </div>

        <p className="mt-2 text-[11px] text-muted">
          {disclaimer ??
            (lang === 'bn'
              ? 'ব্যক্তিগত যোগাযোগ বা পেমেন্টের তথ্য দেবেন না। পরামর্শগুলো কেবল তথ্যের জন্য।'
              : 'Do not share personal contact or payment details. Suggestions are informational only.')}
        </p>
      </form>
    </div>
  );
}

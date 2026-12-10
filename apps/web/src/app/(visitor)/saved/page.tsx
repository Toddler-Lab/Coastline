'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BedDouble, Heart, MapPin, Trash2, UtensilsCrossed } from '@/components/ui/icons';
import type { SavedItemType } from '@coastline/api-contracts';
import { useSaved } from '@/components/patterns/save-button';
import { useSession } from '@/components/patterns/session';
import { SignInPrompt } from '@/components/auth/sign-in-prompt';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { EmptyState, Skeleton } from '@/components/ui/feedback-states';
import { clientApi } from '@/lib/api';
import { localizeDigits } from '@/lib/format';
import { useLanguage } from '@/components/patterns/language';

type FilterType = 'ALL' | SavedItemType;

export default function SavedPage() {
  const { user } = useSession();
  const { data: items, isLoading, mutate } = useSaved();
  const [filter, setFilter] = useState<FilterType>('ALL');
  const { lang, t } = useLanguage();

  if (!user) {
    return (
      <div className="page max-w-4xl pb-16">
        <PageHeader
          title={t('Saved items', 'সংরক্ষিত তালিকা')}
          subtitle={t(
            'Stays, dining spots, and destinations you bookmarked for your trip.',
            'আপনার ভ্রমণের জন্য সংরক্ষণ করা থাকার জায়গা, খাবারের জায়গা ও গন্তব্য।',
          )}
          className="lg:pt-6"
        />
        <SignInPrompt
          title={t('Sign in to view saved places', 'সংরক্ষিত জায়গা দেখতে সাইন ইন করুন')}
          body={t(
            'Bookmark stays, dining venues, and beach spots across devices.',
            'যেকোনো ডিভাইস থেকে আপনার পছন্দের থাকার জায়গা, খাবার ও স্পট সংরক্ষণ করুন।',
          )}
          nextPath="/saved"
          signInLabel={t('Sign in', 'সাইন ইন')}
          signUpLabel={t('Create account', 'নতুন অ্যাকাউন্ট')}
        />
      </div>
    );
  }
  const typeLabel = (type: SavedItemType) =>
    type === 'HOTEL'
      ? t('Stay', 'থাকার জায়গা')
      : type === 'VENUE'
        ? t('Dining', 'খাবার')
        : t('Spot', 'স্পট');

  const filtered = items
    ? items.filter((item) => (filter === 'ALL' ? true : item.type === filter))
    : [];

  async function removeSaved(type: SavedItemType, key: string) {
    if (!items) return;
    const next = items.filter((item) => !(item.type === type && item.key === key));
    await mutate(next, { revalidate: false });
    try {
      await clientApi('/saved', {
        method: 'DELETE',
        body: JSON.stringify({ type, key }),
      });
    } catch {
      await mutate();
    }
  }

  return (
    <div className="page max-w-4xl pb-16">
      <PageHeader
        title={t('Saved items', 'সংরক্ষিত তালিকা')}
        subtitle={t(
          'Stays, dining spots, and destinations you bookmarked for your trip.',
          'আপনার ভ্রমণের জন্য সংরক্ষণ করা থাকার জায়গা, খাবারের জায়গা ও গন্তব্য।',
        )}
        className="lg:pt-6"
      />

      {/* Filter Tabs */}
      <div
        className="mt-6 flex flex-wrap gap-2"
        role="tablist"
        aria-label={t('Filter saved items', 'সংরক্ষিত তালিকা ফিল্টার করুন')}
      >
        {[
          { id: 'ALL' as const, label: t('All saved', 'সব সংরক্ষিত') },
          { id: 'HOTEL' as const, label: t('Stays', 'থাকার জায়গা'), icon: BedDouble },
          { id: 'VENUE' as const, label: t('Dining', 'খাবার'), icon: UtensilsCrossed },
          { id: 'SPOT' as const, label: t('Spots', 'স্পট'), icon: MapPin },
        ].map((tab) => {
          const isSelected = filter === tab.id;
          const count = items
            ? tab.id === 'ALL'
              ? items.length
              : items.filter((i) => i.type === tab.id).length
            : 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setFilter(tab.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                isSelected
                  ? 'bg-action-bg text-action-fg shadow-md'
                  : 'bg-surface shadow-1 ring-1 ring-line text-muted hover:border-primary/40 hover:text-fg'
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs ${
                  isSelected ? 'bg-action-fg text-action-bg' : 'bg-surface-alt text-muted'
                }`}
              >
                {localizeDigits(count, lang)}
              </span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Heart}
          className="mt-8"
          title={
            filter === 'ALL'
              ? t('Nothing saved yet', 'এখনো কিছু সংরক্ষণ করা হয়নি')
              : t(`No saved ${filter.toLowerCase()}s`, `সংরক্ষিত কোনো ${typeLabel(filter)} নেই`)
          }
          body={t(
            'Tap the heart icon on any hotel, dining venue, or tourist spot to keep it in your saved trip collection.',
            'যেকোনো হোটেল, খাবারের জায়গা বা পর্যটন স্পটের হার্ট আইকনে চাপ দিয়ে সংরক্ষণ করুন।',
          )}
          action={{ label: t('Explore Bangladesh', 'বাংলাদেশ ঘুরে দেখুন'), href: '/' }}
        />
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div
              key={`${item.type}-${item.key}`}
              className="bg-surface shadow-1 ring-1 ring-line group relative flex flex-col justify-between overflow-hidden rounded-2xl p-4 transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
                    {typeLabel(item.type)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeSaved(item.type, item.key)}
                    aria-label={t(`Remove ${item.title}`, `${item.title} সরান`)}
                    className="rounded-full p-1.5 text-muted hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <h3 className="mt-3 text-lg font-bold text-fg group-hover:text-primary">
                  {item.title}
                </h3>
                {item.subtitle ? <p className="mt-1 text-sm text-muted">{item.subtitle}</p> : null}
              </div>

              <div className="mt-4 pt-3 border-t border-line/60">
                <Link
                  href={item.href || '/'}
                  className="inline-flex w-full items-center justify-center rounded-xl bg-surface-alt py-2 text-sm font-semibold text-fg transition-colors hover:bg-action-bg hover:text-action-fg"
                >
                  {t('View & Book →', 'দেখুন ও বুক করুন →')}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

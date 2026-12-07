'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  Heart,
  Inbox,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Store,
  UserRound,
} from '@/components/ui/icons';
import { buttonClass } from '@/components/ui/button';
import { Avatar } from '@/components/ui/display';
import { AuthForm } from '@/components/auth/auth-form';
import { SpotlightCard } from '@/components/motion/primitives';
import { useSession, WORKSPACE_HOME, WORKSPACE_LABEL } from '@/components/patterns/session';

export function LandingAccountSection({ lang = 'en' }: { lang?: 'en' | 'bn' }) {
  const { user } = useSession();
  const bn = lang === 'bn';

  if (user) {
    const staffWorkspace =
      user.role === 'ADMIN'
        ? 'admin'
        : user.role === 'PROVIDER'
          ? 'provider'
          : user.role === 'DESK'
            ? 'desk'
            : null;

    return (
      <section
        id="account"
        aria-labelledby="landing-account-heading"
        className="px-5 py-8 sm:px-8 sm:py-10"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar
              name={user.name}
              className="size-14 text-lg font-bold shadow-md ring-2 ring-primary/30"
            />
            <div className="min-w-0">
              <p className="text-caption font-semibold uppercase tracking-[0.14em] text-primary">
                {bn ? 'স্বাগতম' : 'Signed in'}
              </p>
              <h2 id="landing-account-heading" className="text-h2 font-bold text-fg">
                {bn ? `ফিরে আসার জন্য ধন্যবাদ, ${user.name}` : `Welcome back, ${user.name}`}
              </h2>
              <p className="mt-0.5 text-body-sm text-muted">
                @{user.username} · {user.role}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/trips" className={buttonClass('primary')}>
              <CalendarDays aria-hidden className="size-4" />
              {bn ? 'আমার ট্রিপ' : 'My Trips'}
            </Link>
            <Link href="/saved" className={buttonClass('secondary')}>
              <Heart aria-hidden className="size-4" />
              {bn ? 'সংরক্ষিত' : 'Saved'}
            </Link>
            <Link href="/inbox" className={buttonClass('secondary')}>
              <Inbox aria-hidden className="size-4" />
              {bn ? 'ইনবক্স' : 'Inbox'}
            </Link>
            <Link href="/profile" className={buttonClass('ghost')}>
              <UserRound aria-hidden className="size-4" />
              {bn ? 'প্রোফাইল' : 'Profile'}
            </Link>
            {staffWorkspace ? (
              <Link href={WORKSPACE_HOME[staffWorkspace]} className={buttonClass('secondary')}>
                <LayoutDashboard aria-hidden className="size-4" />
                {WORKSPACE_LABEL[staffWorkspace]}
              </Link>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="account"
      aria-labelledby="landing-account-heading"
      className="px-5 py-8 sm:px-8 sm:py-12"
    >
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left: Traveler account value + Provider partner callout */}
        <div className="space-y-6 lg:col-span-6">
          <div>
            <p className="text-caption font-semibold uppercase tracking-[0.14em] text-primary">
              {bn ? 'কোস্টলাইন অ্যাকাউন্ট' : 'Coastline Account'}
            </p>
            <h2 id="landing-account-heading" className="mt-1 text-h2 font-bold text-fg">
              {bn
                ? 'বাংলাদেশের প্রতিটি ভ্রমণের জন্য একটি অ্যাকাউন্ট'
                : 'One account for every trip across Bangladesh'}
            </h2>
            <p className="mt-3 text-body-sm text-muted">
              {bn
                ? 'সাইন আপ করতে কোনো ফোন ওটিপি লাগে না—ইউজারনেম, ইমেইল ও পাসওয়ার্ড দিয়েই সেকেন্ডের মধ্যে শুরু করুন।'
                : 'No SMS OTP needed — join in seconds with your unique @username, email, and password (international travelers welcome).'}
            </p>
          </div>

          <ul className="space-y-3.5">
            <li className="glass-tile flex items-start gap-3 rounded-2xl border border-[var(--glass-edge)] p-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <QrCode aria-hidden className="size-4" />
              </span>
              <div>
                <p className="text-label font-semibold text-fg">
                  {bn ? 'ট্রিপ ও অফলাইন কিউআর টিকিট' : 'Synced Trips & Offline QR Tickets'}
                </p>
                <p className="text-caption text-muted">
                  {bn
                    ? 'সানবেড, হোটেল, টেবিল ও রাইড বুকিং একসাথে রাখুন এবং অফলাইনেও টিকিট দেখান।'
                    : 'Keep every booking in one timeline and access QR tickets even with weak beach signal.'}
                </p>
              </div>
            </li>
            <li className="glass-tile flex items-start gap-3 rounded-2xl border border-[var(--glass-edge)] p-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <Heart aria-hidden className="size-4" />
              </span>
              <div>
                <p className="text-label font-semibold text-fg">
                  {bn ? 'সংরক্ষিত স্থান ও সরাসরি ইনবক্স' : 'Saved Places & Direct Provider Inbox'}
                </p>
                <p className="text-caption text-muted">
                  {bn
                    ? 'পছন্দের রিসোর্ট ও স্পট সেভ করুন, ফটোগ্রাফার ও রাইডের বিড তুলনা করুন।'
                    : 'Bookmark stays and spots, compare sealed photographer or ride bids, and message providers.'}
                </p>
              </div>
            </li>
            <li className="glass-tile flex items-start gap-3 rounded-2xl border border-[var(--glass-edge)] p-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <ShieldCheck aria-hidden className="size-4" />
              </span>
              <div>
                <p className="text-label font-semibold text-fg">
                  {bn ? 'স্পট সহায়তা ও রিপোর্ট' : 'On-the-spot Help & Reports'}
                </p>
                <p className="text-caption text-muted">
                  {bn
                    ? 'হারানো-পাওয়া রিপোর্ট ও অভিযোগ সরাসরি স্থানীয় ডেস্কের সাথে ট্র্যাক করুন।'
                    : 'Track lost-and-found claims and support reports directly with destination desks.'}
                </p>
              </div>
            </li>
          </ul>

          <Link
            href="/become-a-provider"
            className="glass-tile group flex items-center justify-between gap-4 rounded-2xl border border-dashed border-primary/40 p-4 transition-colors hover:border-primary hover:bg-primary-soft/40"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <Store aria-hidden className="size-5" />
              </span>
              <div>
                <p className="text-label font-bold text-fg">
                  {bn
                    ? 'হোটেল, রেস্তোরাঁ, নৌকা বা স্টুডিও আছে?'
                    : 'Running a hotel, restaurant, boat, or studio?'}
                </p>
                <p className="text-caption text-muted">
                  {bn
                    ? 'কোস্টলাইন সেবাদাতা হিসেবে আবেদন করুন'
                    : 'Apply as a Coastline service provider'}
                </p>
              </div>
            </div>
            <ArrowRight
              aria-hidden
              className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1"
            />
          </Link>
        </div>

        {/* Right: Embedded Sign in / Create account card */}
        <SpotlightCard
          lift={false}
          className="glass-card rounded-3xl border border-[var(--glass-edge)] p-6 sm:p-7 lg:col-span-6"
        >
          <AuthForm initialMode="sign-up" nextPath="/" />
        </SpotlightCard>
      </div>
    </section>
  );
}

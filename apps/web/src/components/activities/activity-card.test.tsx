import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import type { ActivityItem } from '@/lib/activities-data';
import { ActivityCard } from './activity-card';

afterEach(cleanup);

const ACTIVITY: ActivityItem = {
  slug: 'himchari-sunset-tour',
  title: 'Himchari Sunset Tour',
  titleBn: 'হিমছড়ি সূর্যাস্ত ভ্রমণ',
  destinationSlug: 'coxs-bazar',
  destinationName: "Cox's Bazar",
  spotSlug: 'himchari',
  spotName: 'Himchari',
  category: 'tours',
  bookingMode: 'TIME_SLOT',
  summary: 'Guided cliffside sunset walk and viewpoint stop.',
  description: 'Full description',
  priceMinor: 120000,
  currency: 'BDT',
  priceUnitLabel: 'person',
  duration: '2 hrs',
  groupLimit: 'Max 8',
  rating: 4.8,
  reviewsCount: 14,
  image: '/media/places/coxs_himchari_coast.webp',
  gallery: [],
  providerName: 'Coastline Guides',
  cancellationText: 'Free cancellation',
  safetyNote: 'Wear grip shoes',
  highlights: [],
  included: [],
  slots: [],
};

describe('ActivityCard', () => {
  it('omits the service type badge and mode pill by default', () => {
    render(
      <LanguageProvider initial="en">
        <ActivityCard activity={ACTIVITY} />
      </LanguageProvider>,
    );

    expect(screen.queryByText('Things to do')).toBeNull();
    expect(screen.queryByText('Timed slot')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Himchari Sunset Tour' })).toBeTruthy();
    expect(screen.getByLabelText('Rated 4.8 out of 5')).toBeTruthy();
  });

  it('renders the service type badge when showTypeBadge is true', () => {
    render(
      <LanguageProvider initial="en">
        <ActivityCard activity={ACTIVITY} showTypeBadge />
      </LanguageProvider>,
    );

    expect(screen.getByText('Things to do')).toBeTruthy();
    expect(screen.queryByText('Timed slot')).toBeNull();
  });
});

import type { Metadata } from 'next';
import { ActivitiesDirectory } from '@/components/activities/activities-directory';

export const metadata: Metadata = {
  title: 'Activities & Experiences | Coastline',
  description:
    'Book parasailing, Marine Drive jeep rides, Kaptai Lake & Ratargul boat trips, and park entry passes across Bangladesh.',
};

export default function ActivitiesPage() {
  return <ActivitiesDirectory />;
}

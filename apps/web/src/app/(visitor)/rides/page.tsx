import type { Metadata } from 'next';
import { RidesDirectory } from '@/components/rides/rides-directory';

export const metadata: Metadata = {
  title: 'Ride Fares & Vehicle Hire | Coastline',
  description:
    'Compare transparent fares and hire bikes, TomToms, sedan cars, Noah/Hiace microbuses, and Chander Gari jeeps across Bangladesh.',
};

export default function RidesPage() {
  return <RidesDirectory />;
}

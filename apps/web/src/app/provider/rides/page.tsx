import type { Metadata } from 'next';
import { ProviderRidesBoard } from '@/components/workspace/provider-rides-board';

export const metadata: Metadata = { title: 'Ride Bids & Trips' };

export default function Page() {
  return <ProviderRidesBoard />;
}

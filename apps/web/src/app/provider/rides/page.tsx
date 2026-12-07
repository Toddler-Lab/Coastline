import type { Metadata } from 'next';
import { ProviderRidesBoard } from '@/components/workspace/provider-rides-board';
import { ProviderServiceGate } from '@/components/workspace/provider-service-gate';

export const metadata: Metadata = { title: 'Ride Bids & Trips' };

export default function Page() {
  return (
    <ProviderServiceGate required={['RIDE']} sectionTitle="Ride Bids & Trips">
      <ProviderRidesBoard />
    </ProviderServiceGate>
  );
}

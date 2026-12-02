import type { Metadata } from 'next';
import { ProviderRequestsBoard } from '@/components/workspace/provider-requests-board';
import { ProviderServiceGate } from '@/components/workspace/provider-service-gate';

export const metadata: Metadata = { title: 'Requests & Studio' };

export default function Page() {
  return (
    <ProviderServiceGate required={['PHOTOGRAPHER']} sectionTitle="Photo Studio & Requests">
      <ProviderRequestsBoard />
    </ProviderServiceGate>
  );
}

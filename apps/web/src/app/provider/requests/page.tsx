import type { Metadata } from 'next';
import { ProviderRequestsBoard } from '@/components/workspace/provider-requests-board';

export const metadata: Metadata = { title: 'Requests & Studio' };

export default function Page() {
  return <ProviderRequestsBoard />;
}

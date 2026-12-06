import type { Metadata } from 'next';
import { CheckoutFlow } from '@/components/flows/checkout-flow';
import { getI18n } from '@/lib/i18n-server';
import { translate } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'checkout.title') };
}

export default async function CheckoutPage({ params }: { params: Promise<{ draft: string }> }) {
  const { draft } = await params;
  return <CheckoutFlow draftId={draft} />;
}
